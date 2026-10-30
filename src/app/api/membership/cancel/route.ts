import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { activeSubscriptionFor, syncSubscriptionFromPaypal } from '@/lib/membership';
import { cancelSubscription, paypalConfigured } from '@/lib/paypal';

/* Owner-initiated cancellation: cancels at PayPal first, then mirrors the real state. */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });
  const sub = await activeSubscriptionFor(user.id);
  if (!sub?.paypal_subscription_id) return NextResponse.json({ error: 'no-subscription' }, { status: 404 });
  if (!paypalConfigured()) return NextResponse.json({ error: 'payments-not-configured' }, { status: 503 });
  try {
    let body: any = {};
    try { body = await req.json(); } catch { /* reason optional */ }
    const { getSubscription } = await import('@/lib/paypal');
    const remote = await getSubscription(sub.paypal_subscription_id);
    const remoteStatus = String(remote?.status ?? '').toUpperCase();
    if (remoteStatus === 'APPROVAL_PENDING' || remoteStatus === 'PENDING') {
      /* Never activated: nothing billable exists at PayPal — close the local intent. */
      const { exec } = await import('@/lib/db');
      await exec(`UPDATE gameverse.subscriptions SET status = 'canceled', canceled_at = now() WHERE id = $1`, [sub.id]);
      return NextResponse.json({ status: 'canceled' });
    }
    await cancelSubscription(sub.paypal_subscription_id, String(body?.reason ?? 'owner-request'));
    const state = await syncSubscriptionFromPaypal(sub.paypal_subscription_id);
    return NextResponse.json({ status: state });
  } catch (e) {
    console.error('cancel failed', e);
    return NextResponse.json({ error: 'cancel-failed' }, { status: 502 });
  }
}
