import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { expireStaleMemberships, syncSubscriptionFromPaypal } from '@/lib/membership';

/* Membership hygiene cron (same Bearer CRON_SECRET guard as /api/cron/digest):
   1) re-sync subscriptions whose period ended (missed webhooks), 2) expire stale tiers. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization') ?? '';
  if (!secret || auth !== `Bearer ${secret}`) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const overdue = await q<{ paypal_subscription_id: string }>(
    `SELECT paypal_subscription_id FROM gameverse.subscriptions
      WHERE status = 'active' AND paypal_subscription_id IS NOT NULL
        AND current_period_end IS NOT NULL AND current_period_end < now() - interval '2 days'
      LIMIT 50`);
  let synced = 0;
  for (const s of overdue) {
    try { await syncSubscriptionFromPaypal(s.paypal_subscription_id!); synced++; } catch (e) { console.error('cron sync', e); }
  }
  const expired = await expireStaleMemberships();
  return NextResponse.json({ ok: true, source: 'cron', synced, expired });
}
