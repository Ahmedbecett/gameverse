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

export async function listPlans(): Promise<Plan[]> {
  const rows = await q<Plan>(
    `SELECT * FROM gameverse.membership_plans WHERE active = true ORDER BY
     CASE tier WHEN 'plus' THEN 1 WHEN 'pro' THEN 2 ELSE 3 END, interval`);
  return rows;
}

export async function planById(id: number): Promise<Plan | null> {
  return one<Plan>(`SELECT * FROM gameverse.membership_plans WHERE id = $1`, [id]);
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
