import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { q, one } from '@/lib/db';
import {
  refCodeFor, tierFor, payoutState, summarize,
  normalizeRefCode, isSelfReferral
} from '@/lib/affiliate';

/* Affiliate API:
   GET  → dashboard for the signed-in user (creates code on first hit)
   POST → record a click { code } or attribute a signup { code, buyerId? }
*/

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });

  const code = refCodeFor(user.id);
  await one(
    `INSERT INTO public.affiliates (user_id, ref_code) VALUES ($1, $2)
     ON CONFLICT (user_id) DO NOTHING`,
    [user.id, code]
  );

  const aff = await one<{
    tier: string; pending_cents: number; paid_cents: number;
    clicks_30d: number; signups_30d: number; sales_30d: number;
  }>(
    `SELECT tier, pending_cents, paid_cents, clicks_30d, signups_30d, sales_30d
       FROM public.affiliates WHERE user_id = $1`,
    [user.id]
  );

  const stats = await one<{ clicks: number; signups: number; sales: number; revenue: number; commission: number }>(
    `SELECT
       count(*) FILTER (WHERE clicked_at > now() - interval '30 days') AS clicks,
       count(*) FILTER (WHERE buyer_id IS NOT NULL AND purchased_at > now() - interval '30 days') AS signups,
       count(*) FILTER (WHERE purchased_at > now() - interval '30 days') AS sales,
       COALESCE(sum(order_cents) FILTER (WHERE purchased_at > now() - interval '30 days'), 0) AS revenue,
       COALESCE(sum(commission_cents) FILTER (WHERE purchased_at > now() - interval '30 days'), 0) AS commission
     FROM public.affiliate_attribution WHERE ref_code = $1`,
    [code]
  );

  const tier = tierFor(aff?.sales_30d ?? 0);
  const pending = aff?.pending_cents ?? 0;
  const payout = payoutState(pending);
  const derived = summarize({
    clicks: Number(stats?.clicks ?? 0),
    signups: Number(stats?.signups ?? 0),
    sales: Number(stats?.sales ?? 0),
    revenueCents: Number(stats?.revenue ?? 0),
    commissionCents: Number(stats?.commission ?? 0)
  });

  return NextResponse.json({
    code,
    tier: tier.id,
    commissionBps: tier.commissionBps,
    pendingCents: pending,
    paidCents: aff?.paid_cents ?? 0,
    payout,
    window30d: {
      clicks: Number(stats?.clicks ?? 0),
      signups: Number(stats?.signups ?? 0),
      sales: Number(stats?.sales ?? 0),
      ...derived
    }
  });
}

export async function POST(req: Request) {
  let body: { code?: string; event?: 'click' | 'signup'; buyerId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'bad-json' }, { status: 400 });
  }

  const code = normalizeRefCode(body.code);
  if (!code) return NextResponse.json({ error: 'bad-code' }, { status: 400 });

  const aff = await one<{ user_id: string }>(
    `SELECT user_id FROM public.affiliates WHERE ref_code = $1`,
    [code]
  );
  if (!aff) return NextResponse.json({ error: 'unknown-code' }, { status: 404 });

  const visitor = String(
    (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() ||
    req.headers.get('x-real-ip') ||
    'anon'
  ).slice(0, 64);

  if (body.event === 'signup') {
    const buyerId = body.buyerId ? String(body.buyerId) : null;
    if (buyerId && isSelfReferral(aff.user_id, buyerId)) {
      return NextResponse.json({ error: 'self-referral' }, { status: 400 });
    }
    await one(
      `INSERT INTO public.affiliate_attribution (ref_code, visitor_hash, buyer_id)
       VALUES ($1, $2, $3)
       ON CONFLICT (ref_code, visitor_hash) DO UPDATE SET
         buyer_id = COALESCE(affiliate_attribution.buyer_id, EXCLUDED.buyer_id),
         purchased_at = CASE WHEN affiliate_attribution.buyer_id IS NULL
                              AND EXCLUDED.buyer_id IS NOT NULL THEN now()
                              ELSE affiliate_attribution.purchased_at END`,
      [code, visitor, buyerId]
    );
    await one(
      `UPDATE public.affiliates SET signups_30d = signups_30d + 1 WHERE user_id = $1`,
      [aff.user_id]
    );
    return NextResponse.json({ ok: true });
  }

  // default: click
  await one(
    `INSERT INTO public.affiliate_attribution (ref_code, visitor_hash)
     VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [code, visitor]
  );
  await one(
    `UPDATE public.affiliates SET clicks_30d = clicks_30d + 1 WHERE user_id = $1`,
    [aff.user_id]
  );
  return NextResponse.json({ ok: true });
}
