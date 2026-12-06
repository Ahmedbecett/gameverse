/* G1/P2 — provision PayPal catalog product + billing plans (sandbox or live by PAYPAL_MODE)
   and mirror them into gameverse.membership_plans with real paypal_plan_id values.
   usage: PAYPAL_CLIENT_ID=.. PAYPAL_SECRET=.. DATABASE_URL=.. node scripts/provision-paypal-plans.mjs
   Prices (cents) are overridable via env: PLUS_MONTH_CENTS etc. Idempotent: reuses stored plan ids. */
import pg from 'pg';

const base = (process.env.PAYPAL_MODE === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com');
const clientId = process.env.PAYPAL_CLIENT_ID;
const secret = process.env.PAYPAL_SECRET || process.env.PAYPAL_CLIENT_SECRET;
if (!clientId || !secret) { console.error('PAYPAL_CLIENT_ID / PAYPAL_SECRET missing'); process.exit(1); }

const money = (cents) => (cents / 100).toFixed(2);
const PLANS = [
  { tier: 'plus', interval: 'month', name: 'GameVerse Plus Monthly', cents: Number(process.env.PLUS_MONTH_CENTS ?? 399) },
  { tier: 'plus', interval: 'year', name: 'GameVerse Plus Yearly', cents: Number(process.env.PLUS_YEAR_CENTS ?? 3599) },
  { tier: 'pro', interval: 'month', name: 'GameVerse Pro Monthly', cents: Number(process.env.PRO_MONTH_CENTS ?? 799) },
  { tier: 'pro', interval: 'year', name: 'GameVerse Pro Yearly', cents: Number(process.env.PRO_YEAR_CENTS ?? 7199) }
];
const BENEFITS = {
  plus: { items: ['play_online', 'community_read', 'community_post', 'no_ads', 'library_cloud', 'support_priority'] },
  pro: { items: ['play_online', 'community_read', 'community_post', 'no_ads', 'library_cloud', 'support_priority', 'pro_badge', 'early_access'] }
};

let token;
async function api(path, init = {}) {
  if (!token) {
    const r = await fetch(base + '/v1/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + Buffer.from(`${clientId}:${secret}`).toString('base64') },
      body: 'grant_type=client_credentials'
    });
    if (!r.ok) throw new Error('oauth ' + r.status);
    token = (await r.json()).access_token;
  }
  const r = await fetch(base + path, { ...init, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(init.headers ?? {}) } });
  const text = await r.text();
  if (!r.ok) throw new Error(`paypal ${path} -> ${r.status}: ${text.slice(0, 250)}`);
  return text ? JSON.parse(text) : {};
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_URL.includes('localhost') ? undefined : { rejectUnauthorized: false } });
await client.connect();

const product = await api('/v1/catalogs/products', {
  method: 'POST',
  body: JSON.stringify({ name: 'GameVerse Membership', description: 'Paid membership tiers for the GameVerse platform', type: 'SERVICE' })
}).catch(async (e) => {
  const list = await api('/v1/catalogs/products?page_size=100');
  const found = (list.products ?? []).find((p) => p.name === 'GameVerse Membership');
  if (!found) throw e;
  return found;
});
console.log('catalog product:', product.id);

for (const p of PLANS) {
  const existing = await client.query('SELECT id, paypal_plan_id, price_cents FROM gameverse.membership_plans WHERE tier=$1 AND interval=$2', [p.tier, p.interval]);
  if (existing.rows[0]?.paypal_plan_id) { console.log(`skip ${p.tier}/${p.interval} (already ${existing.rows[0].paypal_plan_id})`); continue; }
  const list = await api(`/v1/billing/plans?product_id=${product.id}&page_size=100`).catch(() => ({ plans: [] }));
  let plan = (list.plans ?? []).find((x) => x.name === p.name);
  if (!plan) {
    plan = await api('/v1/billing/plans', {
      method: 'POST',
      body: JSON.stringify({
        product_id: product.id,
        name: p.name,
        billing_cycles: [{
          tenure_type: 'REGULAR',
          sequence: 1,
          total_cycles: 0,
          frequency: p.interval === 'month' ? { interval_unit: 'MONTH', interval_count: 1 } : { interval_unit: 'YEAR', interval_count: 1 },
          pricing_scheme: { fixed_price: { currency_code: 'USD', value: money(p.cents) } }
        }],
        payment_preferences: { auto_bill_outstanding: true, payment_failure_policy: 'CANCEL' }
      })
    });
  }
  const fresh = await api(`/v1/billing/plans/${plan.id}`);
  if (fresh.status !== 'ACTIVE') {
    await api(`/v1/billing/plans/${plan.id}/activate`, { method: 'POST', body: '{}' }).catch(async (e) => {
      const again = await api(`/v1/billing/plans/${plan.id}`);
      if (again.status !== 'ACTIVE') throw e;
    });
  }
  await client.query(
    `INSERT INTO gameverse.membership_plans (tier, interval, name, price_cents, currency, paypal_plan_id, benefits, active)
     VALUES ($1,$2,$3,$4,'USD',$5,$6,true)
     ON CONFLICT (tier, interval) DO UPDATE SET paypal_plan_id = $5, price_cents = $4, name = $3, benefits = $6, active = true`,
    [p.tier, p.interval, p.name, p.cents, plan.id, JSON.stringify(BENEFITS[p.tier])]
  );
  console.log(`provisioned ${p.tier}/${p.interval} -> ${plan.id} ($${money(p.cents)})`);
}
await client.end();
console.log('plans provisioned');
