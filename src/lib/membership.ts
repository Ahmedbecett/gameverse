/* G1/P2 — memberships. The `memberships` table is the single server-side source of truth.
   Every benefit check goes through hasBenefit(); the browser can never grant a tier. */
import { one, q, exec } from './db';
import type { SessionUser } from './auth';

export type Tier = 'free' | 'plus' | 'pro';
export type Plan = {
  id: number; tier: Tier; interval: 'month' | 'year'; name: string;
  price_cents: number; currency: string; paypal_plan_id: string | null; benefits: any; active: boolean;
};
export type Membership = { tier: Tier; source: string; since: string; expires_at: string | null };

export const DEFAULT_BENEFITS: Record<Tier, string[]> = {
  free: ['play_online', 'community_read'],
  plus: ['play_online', 'community_read', 'community_post', 'no_ads', 'library_cloud', 'support_priority'],
  pro: ['play_online', 'community_read', 'community_post', 'no_ads', 'library_cloud', 'support_priority', 'pro_badge', 'early_access']
};

const SEED_PLANS: Array<{ tier: 'plus' | 'pro'; interval: 'month' | 'year'; name: string; price_cents: number }> = [
  { tier: 'plus', interval: 'month', name: 'GameVerse Plus Monthly', price_cents: 399 },
  { tier: 'plus', interval: 'year', name: 'GameVerse Plus Yearly', price_cents: 3599 },
  { tier: 'pro', interval: 'month', name: 'GameVerse Pro Monthly', price_cents: 799 },
  { tier: 'pro', interval: 'year', name: 'GameVerse Pro Yearly', price_cents: 7199 }
];

let plansEnsured: Promise<void> | null = null;
export async function ensureDefaultPlans(): Promise<void> {
  if (!plansEnsured) {
    plansEnsured = (async () => {
      for (const p of SEED_PLANS) {
        await exec(
          `INSERT INTO gameverse.membership_plans (tier, interval, name, price_cents, currency, benefits, active)
           VALUES ($1, $2, $3, $4, 'USD', $5, true)
           ON CONFLICT (tier, interval) DO NOTHING`,
          [p.tier, p.interval, p.name, p.price_cents, JSON.stringify({ items: DEFAULT_BENEFITS[p.tier] })]
        );
      }
    })().catch(() => { plansEnsured = null; });
  }
  await plansEnsured;
}

export async function listPlans(): Promise<Plan[]> {
  await ensureDefaultPlans();
  const rows = await q<Plan>(
    `SELECT * FROM gameverse.membership_plans WHERE active = true ORDER BY
     CASE tier WHEN 'plus' THEN 1 WHEN 'pro' THEN 2 ELSE 3 END,
     CASE interval WHEN 'month' THEN 1 ELSE 2 END`);
  return rows;
}

export async function planById(id: number): Promise<Plan | null> {
  await ensureDefaultPlans();
  return one<Plan>(`SELECT * FROM gameverse.membership_plans WHERE id = $1`, [id]);
}

export async function tierForUserId(userId: string): Promise<Tier> {
  const row = await one<{ tier: Tier; expires_at: string | null }>(
    `SELECT tier, expires_at FROM gameverse.memberships WHERE user_id = $1`, [userId]);
  if (!row) return 'free';
  if (row.expires_at && new Date(row.expires_at) < new Date()) return 'free';
  return row.tier;
}

export async function grantManualMembership(userId: string, tier: Tier, days?: number | null): Promise<void> {
  if (tier === 'free') {
    await downgradeToFree(userId);
    return;
  }
  const expiresAt = days && days > 0 ? new Date(Date.now() + days * 86_400_000).toISOString() : null;
  await exec(
    `INSERT INTO gameverse.memberships (user_id, tier, source, subscription_id, since, expires_at)
     VALUES ($1, $2, 'manual', NULL, now(), $3)
     ON CONFLICT (user_id) DO UPDATE SET tier = $2, source = 'manual', subscription_id = NULL, since = now(), expires_at = $3`,
    [userId, tier, expiresAt]
  );
}

export async function membershipFor(user: SessionUser): Promise<Membership> {
  const row = await one<Membership & { expires_at: string | null }>(
    `SELECT tier, source, since, expires_at FROM gameverse.memberships WHERE user_id = $1`, [user.id]);
  if (!row) return { tier: 'free', source: 'free', since: new Date().toISOString(), expires_at: null };
  if (row.expires_at && new Date(row.expires_at) < new Date()) return { tier: 'free', source: 'free', since: row.since, expires_at: row.expires_at };
  return row;
}

/* Server-side benefit gate. Anonymous visitors are always 'free'. */
export async function hasBenefit(user: SessionUser | null, benefit: string): Promise<boolean> {
  if (!user) return DEFAULT_BENEFITS.free.includes(benefit);
  const m = await membershipFor(user);
  const plans = await listPlans();
  const plan = plans.find((p) => p.tier === m.tier);
  const benefits: string[] = Array.isArray(plan?.benefits?.items) ? plan!.benefits.items : DEFAULT_BENEFITS[m.tier];
  return benefits.includes(benefit);
}

/* Called from subscription webhooks + the return flow. Never from client input alone. */
export async function grantFromSubscription(userId: string, subscriptionId: string, periodEnd: string | null): Promise<void> {
  const sub = await one<{ id: string; plan_id: number }>(`SELECT id, plan_id FROM gameverse.subscriptions WHERE paypal_subscription_id = $1`, [subscriptionId]);
  if (!sub) return;
  const plan = await planById(sub.plan_id);
  if (!plan) return;
  await exec(
    `INSERT INTO gameverse.memberships (user_id, tier, source, subscription_id, since, expires_at)
     VALUES ($1, $2, 'subscription', $3, now(), $4)
     ON CONFLICT (user_id) DO UPDATE SET tier = $2, source = 'subscription', subscription_id = $3, since = now(), expires_at = $4`,
    [userId, plan.tier, sub.id, periodEnd]);
}

export async function downgradeToFree(userId: string): Promise<void> {
  await exec(
    `INSERT INTO gameverse.memberships (user_id, tier, source, since) VALUES ($1, 'free', 'free', now())
     ON CONFLICT (user_id) DO UPDATE SET tier = 'free', source = 'free', subscription_id = NULL, since = now(), expires_at = NULL`,
    [userId]);
}

/* Cron-safe: expire memberships whose period ended without a renewal webhook. */
export async function expireStaleMemberships(): Promise<number> {
  const stale = await q<{ user_id: string }>(
    `SELECT user_id FROM gameverse.memberships WHERE expires_at IS NOT NULL AND expires_at < now() AND tier <> 'free'`);
  for (const s of stale) await downgradeToFree(s.user_id);
  return stale.length;
}

/* Server-side truth sync: ask PayPal for the subscription and mirror its real state.
   Called from /membership/return, webhooks and the cron — never from client input. */
export async function syncSubscriptionFromPaypal(subscriptionId: string): Promise<'active' | 'pending' | 'canceled' | 'expired' | 'suspended' | 'past_due' | 'unknown'> {
  const sub = await one<{ id: string; user_id: string }>(
    `SELECT id, user_id FROM gameverse.subscriptions WHERE paypal_subscription_id = $1`, [subscriptionId]);
  if (!sub) return 'unknown';
  const paypal = await import('./paypal');
  const remote = await paypal.getSubscription(subscriptionId);
  const remoteStatus = String(remote?.status ?? '').toLowerCase();
  const periodEnd: string | null = remote?.billing_info?.next_billing_time ?? null;
  const periodStart: string | null = remote?.billing_info?.last_payment_time ?? null;
  let local: 'active' | 'pending' | 'canceled' | 'expired' | 'suspended' | 'past_due';
  if (remoteStatus === 'active') local = 'active';
  else if (remoteStatus === 'approval_pending' || remoteStatus === 'pending') local = 'pending';
  else if (remoteStatus === 'cancelled') local = 'canceled';
  else if (remoteStatus === 'expired') local = 'expired';
  else if (remoteStatus === 'suspended') local = 'suspended';
  else local = 'past_due';
  await exec(
    `UPDATE gameverse.subscriptions SET status = $1, current_period_start = $2, current_period_end = $3 WHERE id = $4`,
    [local === 'past_due' ? 'past_due' : local, periodStart, periodEnd, sub.id]);
  if (local === 'active') await grantFromSubscription(sub.user_id, subscriptionId, periodEnd);
  if (local === 'canceled' || local === 'expired' || local === 'suspended') {
    if (!periodEnd || new Date(periodEnd) < new Date()) await downgradeToFree(sub.user_id);
    else await exec(`UPDATE gameverse.memberships SET expires_at = $2 WHERE user_id = $1`, [sub.user_id, periodEnd]);
  }
  return local;
}

export async function activeSubscriptionFor(userId: string) {
  return one<{ id: string; paypal_subscription_id: string | null; status: string; plan_id: number; current_period_end: string | null }>(
    `SELECT id, paypal_subscription_id, status, plan_id, current_period_end FROM gameverse.subscriptions
      WHERE user_id = $1 AND status IN ('pending','active') ORDER BY created_at DESC LIMIT 1`, [userId]);
}
