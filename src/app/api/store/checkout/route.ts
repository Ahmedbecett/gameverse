import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { createOrder, beginPaypalCheckout } from '@/lib/store';
import { PaymentNotConfigured, paypalConfigured } from '@/lib/paypal';
import { rateLimit } from '@/lib/db';

/* Checkout entry point. The client sends ONLY product ids + quantities;
   totals are recomputed server-side from the products table. */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });
  if (!(await rateLimit(`checkout:${user.id}`, 20, 3600))) {
    return NextResponse.json({ error: 'rate-limited' }, { status: 429 });
  }
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'bad-json' }, { status: 400 }); }
  const items = Array.isArray(body?.items) ? body.items : [];
  if (!items.length || items.length > 20) return NextResponse.json({ error: 'bad-items' }, { status: 400 });

  if (!paypalConfigured()) {
    return NextResponse.json({ error: 'payments-not-configured' }, { status: 503 });
  }
  try {
    const order = await createOrder(user, items);
    const siteUrl = (process.env.SITE_URL ?? new URL(req.url).origin).replace(/\/$/, '');
    const { approveUrl } = await beginPaypalCheckout(order, siteUrl);
    return NextResponse.json({ orderId: order.id, totalCents: order.total_cents, currency: order.currency, approveUrl });
  } catch (e) {
    if (e instanceof PaymentNotConfigured) return NextResponse.json({ error: 'payments-not-configured' }, { status: 503 });
    if (e instanceof Error && e.message.startsWith('product-unavailable')) return NextResponse.json({ error: e.message }, { status: 409 });
    if (e instanceof Error && ['bad-items', 'invalid-cart-currency-or-price'].includes(e.message)) return NextResponse.json({ error: e.message }, { status: 400 });
    if (e instanceof Error && e.message === 'empty-cart') return NextResponse.json({ error: 'empty-cart' }, { status: 400 });
    console.error('checkout failed', e);
    return NextResponse.json({ error: 'checkout-failed' }, { status: 502 });
  }
}
