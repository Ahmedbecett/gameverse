/* G1 — PayPal server client (Checkout + Subscriptions + webhook signature verification).
   Server-side only. The browser never sees the secret and payment status is never trusted
   from the client: every capture is re-verified against the PayPal API.
   Unset credentials = the feature is honestly OFF (routes answer 503), never fake. */
import { centsToDecimal } from './money';

export class PaymentNotConfigured extends Error {
  constructor() { super('paypal-not-configured'); }
}

type Cfg = { clientId: string; secret: string; webhookId: string; mode: 'sandbox' | 'live' };

function cfg(): Cfg {
  const clientId = process.env.PAYPAL_CLIENT_ID ?? '';
  const secret = process.env.PAYPAL_SECRET || process.env.PAYPAL_CLIENT_SECRET || '';
  const webhookId = process.env.PAYPAL_WEBHOOK_ID ?? '';
  const mode = (process.env.PAYPAL_MODE ?? 'sandbox') === 'live' ? 'live' : 'sandbox';
  if (!clientId || !secret) throw new PaymentNotConfigured();
  return { clientId, secret, webhookId, mode };
}

export function paypalConfigured(): boolean {
  return Boolean(process.env.PAYPAL_CLIENT_ID && (process.env.PAYPAL_SECRET || process.env.PAYPAL_CLIENT_SECRET));
}

const base = (c: Cfg) => (c.mode === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com');

let tokenCache: { token: string; expiresAt: number } | null = null;

async function token(c: Cfg): Promise<string> {
  if (tokenCache && tokenCache.expiresAt > Date.now() + 30_000) return tokenCache.token;
  const res = await fetch(`${base(c)}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: 'Basic ' + Buffer.from(`${c.clientId}:${c.secret}`).toString('base64')
    },
    body: 'grant_type=client_credentials',
    cache: 'no-store'
  });
  if (!res.ok) throw new Error(`paypal oauth failed: ${res.status}`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  tokenCache = { token: j.access_token, expiresAt: Date.now() + j.expires_in * 1000 };
  return tokenCache.token;
}

async function api<T>(c: Cfg, path: string, init: RequestInit = {}): Promise<T> {
  const t = await token(c);
  const res = await fetch(base(c) + path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${t}`,
      ...(init.headers ?? {})
    },
    cache: 'no-store'
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : {};
  if (!res.ok) throw new Error(`paypal ${path} -> ${res.status}: ${text.slice(0, 300)}`);
  return body as T;
}

export type CreatedOrder = { paypalOrderId: string; approveUrl: string };

/* Server-side order creation. amountCents comes from the server recomputation, never the client. */
export async function createCheckoutOrder(opts: {
  referenceId: string;
  amountCents: number;
  currency: string;
  description: string;
  returnUrl: string;
  cancelUrl: string;
}): Promise<CreatedOrder> {
  const c = cfg();
  const j = await api<any>(c, '/v2/checkout/orders', {
    method: 'POST',
    headers: { 'PayPal-Request-Id': `order-${opts.referenceId}` },
    body: JSON.stringify({
      intent: 'CAPTURE',
      purchase_units: [
        {
          reference_id: opts.referenceId,
          description: opts.description.slice(0, 127),
          amount: { currency_code: opts.currency, value: centsToDecimal(opts.amountCents) }
        }
      ],
      application_context: {
        brand_name: 'GameVerse',
        shipping_preference: 'NO_SHIPPING',
        user_action: 'PAY_NOW',
        return_url: opts.returnUrl,
        cancel_url: opts.cancelUrl
      }
    })
  });
  const approve = (j.links ?? []).find((l: any) => l.rel === 'approve');
  if (!approve?.href) throw new Error('paypal order missing approve link');
  return { paypalOrderId: j.id, approveUrl: approve.href };
}

export type CaptureResult = {
  paypalOrderId: string;
  captureId: string | null;
  status: string;            // PayPal order status: COMPLETED / DECLINED / PENDING …
  capturedCents: number | null;
  currency: string | null;
  raw: any;
};

/* The only trustworthy payment check: ask PayPal for the order and read its captures. */
export async function verifyAndCapture(paypalOrderId: string, captureNow: boolean): Promise<CaptureResult> {
  const c = cfg();
  let order = await api<any>(c, `/v2/checkout/orders/${paypalOrderId}`);
  if (captureNow && order.status === 'APPROVED') {
    order = await api<any>(c, `/v2/checkout/orders/${paypalOrderId}/capture`, { method: 'POST', headers: { 'PayPal-Request-Id': `capture-${paypalOrderId}` }, body: '{}' });
  }
  const unit = order.purchase_units?.[0];
  const capture = unit?.payments?.captures?.[0];
  return {
    paypalOrderId: order.id,
    captureId: capture?.id ?? null,
    status: order.status === 'COMPLETED' && capture?.status !== 'COMPLETED' ? (capture?.status ?? 'PENDING') : order.status,
    capturedCents: capture?.amount?.value != null ? Math.round(Number(capture.amount.value) * 100) : null,
    currency: capture?.amount?.currency_code ?? unit?.amount?.currency_code ?? null,
    raw: order
  };
}

export async function refundCapture(captureId: string, amountCents: number, currency: string): Promise<{ refundId: string; status: string; raw: any }> {
  const c = cfg();
  const j = await api<any>(c, `/v2/payments/captures/${captureId}/refund`, {
    method: 'POST',
    headers: { 'PayPal-Request-Id': `refund-${captureId}` },
    body: JSON.stringify({ amount: { currency_code: currency, value: centsToDecimal(amountCents) } })
  });
  return { refundId: j.id, status: j.status, raw: j };
}

/* Subscriptions (P2). Plan ids are created in the PayPal dashboard / API and stored on membership_plans. */
export async function ensurePaypalBillingPlan(opts: {
  name: string;
  interval: 'month' | 'year';
  priceCents: number;
  currency: string;
}): Promise<string> {
  const c = cfg();
  const listProducts = await api<any>(c, '/v1/catalogs/products?page_size=100').catch(() => ({ products: [] }));
  let product = (listProducts.products ?? []).find((p: any) => p.name === 'GameVerse Membership');
  if (!product) {
    product = await api<any>(c, '/v1/catalogs/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'GameVerse Membership',
        description: 'Paid Plus and Pro membership tiers for the GameVerse gaming platform',
        type: 'SERVICE'
      })
    });
  }
  const listPlans = await api<any>(c, `/v1/billing/plans?product_id=${product.id}&page_size=100`).catch(() => ({ plans: [] }));
  let plan = (listPlans.plans ?? []).find((x: any) => x.name === opts.name);
  if (!plan) {
    plan = await api<any>(c, '/v1/billing/plans', {
      method: 'POST',
      body: JSON.stringify({
        product_id: product.id,
        name: opts.name,
        billing_cycles: [{
          tenure_type: 'REGULAR',
          sequence: 1,
          total_cycles: 0,
          frequency: opts.interval === 'month'
            ? { interval_unit: 'MONTH', interval_count: 1 }
            : { interval_unit: 'YEAR', interval_count: 1 },
          pricing_scheme: { fixed_price: { currency_code: opts.currency || 'USD', value: centsToDecimal(opts.priceCents) } }
        }],
        payment_preferences: { auto_bill_outstanding: true, payment_failure_policy: 'CANCEL' }
      })
    });
  }
  const fresh = await api<any>(c, `/v1/billing/plans/${plan.id}`);
  if (fresh.status !== 'ACTIVE') {
    await api<any>(c, `/v1/billing/plans/${plan.id}/activate`, { method: 'POST', body: '{}' }).catch(() => {});
  }
  return String(plan.id);
}

export async function createSubscription(paypalPlanId: string, returnUrl: string, cancelUrl: string): Promise<{ subscriptionId: string; approveUrl: string }> {
  const c = cfg();
  const j = await api<any>(c, '/v1/billing/subscriptions', {
    method: 'POST',
    body: JSON.stringify({
      plan_id: paypalPlanId,
      application_context: { brand_name: 'GameVerse', user_action: 'CONTINUE', return_url: returnUrl, cancel_url: cancelUrl }
    })
  });
  const approve = (j.links ?? []).find((l: any) => l.rel === 'approve');
  return { subscriptionId: j.id, approveUrl: approve?.href ?? '' };
}

export async function getSubscription(subscriptionId: string): Promise<any> {
  const c = cfg();
  return api<any>(c, `/v1/billing/subscriptions/${subscriptionId}`);
}

export async function cancelSubscription(subscriptionId: string, reason: string): Promise<void> {
  const c = cfg();
  await api<any>(c, `/v1/billing/subscriptions/${subscriptionId}/cancel`, {
    method: 'POST',
    body: JSON.stringify({ reason: reason.slice(0, 100) || 'owner-request' })
  });
}

/* Official server-side webhook signature verification (no local cert juggling). */
export async function verifyWebhookSignature(headers: Headers, rawBody: string): Promise<boolean> {
  const c = cfg();
  if (!c.webhookId) return false;
  const need = ['paypal-transmission-id', 'paypal-transmission-time', 'paypal-cert-url', 'paypal-auth-algo', 'paypal-transmission-sig'];
  for (const h of need) if (!headers.get(h)) return false;
  const j = await api<{ verification_status: string }>(c, '/v1/notifications/verify-webhook-signature', {
    method: 'POST',
    body: JSON.stringify({
      transmission_id: headers.get('paypal-transmission-id'),
      transmission_time: headers.get('paypal-transmission-time'),
      cert_url: headers.get('paypal-cert-url'),
      auth_algo: headers.get('paypal-auth-algo'),
      transmission_sig: headers.get('paypal-transmission-sig'),
      webhook_id: c.webhookId,
      webhook_event: JSON.parse(rawBody)
    })
  });
  return j.verification_status === 'SUCCESS';
}
