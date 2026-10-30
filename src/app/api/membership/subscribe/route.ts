import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { planById } from '@/lib/membership';
import { createSubscription, paypalConfigured, PaymentNotConfigured } from '@/lib/paypal';
import { one, exec, rateLimit } from '@/lib/db';

/* Starts a PayPal subscription for a configured plan. Plan ids come from the DB
   (provisioned server-side); the client only sends a numeric plan id. */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });
  if (!(await rateLimit(`subscribe:${user.id}`, 10, 3600))) return NextResponse.json({ error: 'rate-limited' }, { status: 429 });
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'bad-json' }, { status: 400 }); }
  const plan = await planById(Number(body?.planId));
  if (!plan || !plan.active || plan.tier === 'free') return NextResponse.json({ error: 'bad-plan' }, { status: 400 });
  if (!plan.paypal_plan_id || !paypalConfigured()) return NextResponse.json({ error: 'payments-not-configured' }, { status: 503 });
  try {
    const siteUrl = (process.env.SITE_URL ?? new URL(req.url).origin).replace(/\/$/, '');
    const { subscriptionId, approveUrl } = await createSubscription(plan.paypal_plan_id, `${siteUrl}/membership/return`, `${siteUrl}/membership?cancelled=1`);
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
