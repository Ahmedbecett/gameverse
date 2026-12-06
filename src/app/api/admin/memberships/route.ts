import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { ensureDefaultPlans, grantManualMembership, listPlans, type Tier } from '@/lib/membership';
import { ensurePaypalBillingPlan, paypalConfigured } from '@/lib/paypal';
import { one, exec } from '@/lib/db';

export async function POST(req: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'admin-required' }, { status: 403 });
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'bad-json' }, { status: 400 }); }

  if (body?.action === 'provision_paypal') {
    if (!paypalConfigured()) {
      return NextResponse.json({ error: 'payments-not-configured' }, { status: 503 });
    }
    await ensureDefaultPlans();
    const plans = await listPlans();
    const provisioned: Array<{ id: number; tier: string; interval: string; paypalPlanId: string }> = [];
    for (const p of plans) {
      if (p.tier === 'free') continue;
      const paypalPlanId = p.paypal_plan_id || await ensurePaypalBillingPlan({
        name: p.name,
        interval: p.interval,
        priceCents: p.price_cents,
        currency: p.currency
      });
      if (!p.paypal_plan_id) {
        await exec(`UPDATE gameverse.membership_plans SET paypal_plan_id = $1 WHERE id = $2`, [paypalPlanId, p.id]);
      }
      provisioned.push({ id: p.id, tier: p.tier, interval: p.interval, paypalPlanId });
    }
    return NextResponse.json({ ok: true, provisioned });
  }

  if (body?.action === 'grant') {
    const email = String(body?.email ?? '').trim().toLowerCase();
    const tier = String(body?.tier ?? '') as Tier;
    const days = body?.days ? Number(body.days) : null;
    if (!email || !['free', 'plus', 'pro'].includes(tier)) {
      return NextResponse.json({ error: 'bad-payload' }, { status: 400 });
    }
    const user = await one<{ id: string; email: string }>(`SELECT id, email FROM gameverse.users WHERE lower(email) = $1 LIMIT 1`, [email]);
    if (!user) return NextResponse.json({ error: 'user-not-found' }, { status: 404 });
    await grantManualMembership(user.id, tier, days && days > 0 ? days : null);
    return NextResponse.json({ ok: true, email: user.email, tier });
  }

  return NextResponse.json({ error: 'unknown-action' }, { status: 400 });
}
