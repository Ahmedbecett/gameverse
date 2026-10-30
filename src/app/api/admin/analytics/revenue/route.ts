import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { q } from '@/lib/db';

/* Revenue analytics from REAL payment rows only — no estimates, no mocks. */
export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'admin-required' }, { status: 403 });
  const daily = await q(
    `SELECT date_trunc('day', created_at)::date AS day, count(*)::int AS payments, sum(amount_cents)::bigint AS cents
       FROM gameverse.payments WHERE status = 'completed' GROUP BY 1 ORDER BY 1 DESC LIMIT 90`);
  const totals = await q(
    `SELECT coalesce(sum(amount_cents)::bigint, 0) AS gross_cents, count(*)::int AS n
       FROM gameverse.payments WHERE status = 'completed'`);
  const refunded = await q(
    `SELECT coalesce(sum(amount_cents)::bigint, 0) AS refunded_cents, count(*)::int AS n FROM gameverse.refunds WHERE status IN ('completed','pending')`);
  const subscriptions = await q(
    `SELECT status, count(*)::int AS n FROM gameverse.subscriptions GROUP BY status`);
  const members = await q(`SELECT tier, count(*)::int AS n FROM gameverse.memberships WHERE tier <> 'free' GROUP BY tier`);
  return NextResponse.json({ daily, totals: totals[0], refunded: refunded[0], subscriptions, members });
}
