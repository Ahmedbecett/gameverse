import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { planById } from '@/lib/membership';
import { createSubscription, ensurePaypalBillingPlan, paypalConfigured, PaymentNotConfigured } from '@/lib/paypal';
import { exec, rateLimit } from '@/lib/db';

/* Starts a PayPal subscription for a configured plan. Plan ids come from the DB
   (or are auto-provisioned server-side via PayPal API if unset); the client only sends a numeric plan id. */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });
  if (!(await rateLimit(`subscribe:${user.id}`, 10, 3600))) return NextResponse.json({ error: 'rate-limited' }, { status: 429 });
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'bad-json' }, { status: 400 }); }
  const plan = await planById(Number(body?.planId));
  if (!plan || !plan.active || plan.tier === 'free') return NextResponse.json({ error: 'bad-plan' }, { status: 400 });
  if (!paypalConfigured()) return NextResponse.json({ error: 'payments-not-configured' }, { status: 503 });
  try {
    let paypalPlanId = plan.paypal_plan_id;
    if (!paypalPlanId) {
      paypalPlanId = await ensurePaypalBillingPlan({
        name: plan.name,
        interval: plan.interval,
        priceCents: plan.price_cents,
        currency: plan.currency
      });
      await exec(`UPDATE gameverse.membership_plans SET paypal_plan_id = $1 WHERE id = $2`, [paypalPlanId, plan.id]);
    }
    const siteUrl = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin).replace(/\/$/, '');
    const { subscriptionId, approveUrl } = await createSubscription(paypalPlanId, `${siteUrl}/membership/return`, `${siteUrl}/membership?cancelled=1`);
    await exec(
      `INSERT INTO gameverse.subscriptions (user_id, plan_id, paypal_subscription_id, status)
       VALUES ($1, $2, $3, 'pending')
       ON CONFLICT (paypal_subscription_id) DO UPDATE SET user_id = $1, plan_id = $2`,
      [user.id, plan.id, subscriptionId]);
    return NextResponse.json({ subscriptionId, approveUrl });
  } catch (e) {
    if (e instanceof PaymentNotConfigured) return NextResponse.json({ error: 'payments-not-configured' }, { status: 503 });
    console.error('subscribe failed', e);
    return NextResponse.json({ error: 'subscribe-failed' }, { status: 502 });
  }
}
