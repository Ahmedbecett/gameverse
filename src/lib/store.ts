/* G1 — premium store core. Prices are ALWAYS recomputed server-side from the products
   table; client-supplied totals are ignored. Fulfilment is idempotent (unique capture id). */
import { one, q, exec, transaction } from './db';
import type { SessionUser } from './auth';
import { discountPct, sumItems } from './money';
import * as paypal from './paypal';

export type Product = {
  id: number; slug: string; kind: string; title: string; description: string; i18n: any;
  cover_image: string; price_cents: number; compare_at_cents: number | null; currency: string;
  game_id: number | null; delivery: string; metadata: any; status: string;
};

export type ProductView = Product & { discount_pct: number; localized?: { title?: string; description?: string } };

function localize(p: Product, lang: string): ProductView {
  const loc = (p.i18n ?? {})[lang] ?? {};
  return { ...p, discount_pct: discountPct(p.price_cents, p.compare_at_cents), localized: loc };
}

export async function listPublishedProducts(lang = 'en'): Promise<ProductView[]> {
  const rows = await q<Product>(
    `SELECT * FROM gameverse.products WHERE status = 'published' ORDER BY created_at DESC`
  );
  return rows.map((r) => localize(r, lang));
}

export async function getProductBySlug(slug: string, lang = 'en'): Promise<ProductView | null> {
  const r = await one<Product>(`SELECT * FROM gameverse.products WHERE slug = $1 AND status = 'published'`, [slug]);
  return r ? localize(r, lang) : null;
}

export async function getProduct(id: number): Promise<Product | null> {
  return one<Product>(`SELECT * FROM gameverse.products WHERE id = $1`, [id]);
}

export type Order = {
  id: string; user_id: string; status: string; currency: string;
  subtotal_cents: number; discount_cents: number; total_cents: number;
  paypal_order_id: string | null; paid_at: string | null; fulfilled_at: string | null; created_at: string;
};
export type OrderItem = { id: number; order_id: string; product_id: number; title_snapshot: string; unit_cents: number; qty: number };

/* Server-side cart → order. Client sends only product ids + quantities. */
export async function createOrder(user: SessionUser, items: { productId: number; qty: number }[]): Promise<Order> {
  if (!items.length) throw new Error('empty-cart');
  if (items.length > 20 || items.some((it) => !it || !Number.isSafeInteger(it.productId) || it.productId < 1 || !Number.isInteger(it.qty) || it.qty < 1 || it.qty > 10) || new Set(items.map((it) => it.productId)).size !== items.length) throw new Error('bad-items');
  return transaction(async (client) => {
    const result = await client.query<Product>(`SELECT * FROM gameverse.products WHERE id = ANY($1::int[]) FOR SHARE`, [items.map((it) => it.productId)]);
    const byId = new Map(result.rows.map((p) => [p.id, p]));
    const products = items.map((it) => {
      const p = byId.get(it.productId);
      if (!p || p.status !== 'published') throw new Error(`product-unavailable:${it.productId}`);
      return p;
    });
    if (products.some((p) => p.currency !== products[0].currency || p.price_cents <= 0)) throw new Error('invalid-cart-currency-or-price');
    const subtotal = sumItems(products.map((p, i) => ({ unitCents: p.price_cents, qty: items[i].qty })));
    if (!Number.isSafeInteger(subtotal) || subtotal > 2147483647) throw new Error('bad-items');
    const order = (await client.query<Order>(
      `INSERT INTO gameverse.orders (user_id, status, currency, subtotal_cents, discount_cents, total_cents)
       VALUES ($1, 'created', $2, $3, 0, $3) RETURNING *`, [user.id, products[0].currency, subtotal]
    )).rows[0];
    for (let i = 0; i < products.length; i++) {
      const p = products[i];
      await client.query(`INSERT INTO gameverse.order_items (order_id, product_id, title_snapshot, unit_cents, qty) VALUES ($1, $2, $3, $4, $5)`,
        [order.id, p.id, p.title, p.price_cents, items[i].qty]);
    }
    return order;
  });
}

export async function getOrderWithItems(orderId: string): Promise<{ order: Order; items: OrderItem[] } | null> {
  const order = await one<Order>(`SELECT * FROM gameverse.orders WHERE id = $1`, [orderId]);
  if (!order) return null;
  const items = await q<OrderItem>(`SELECT * FROM gameverse.order_items WHERE order_id = $1`, [orderId]);
  return { order, items };
}

export async function ordersFor(user: SessionUser): Promise<Order[]> {
  return q<Order>(`SELECT * FROM gameverse.orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100`, [user.id]);
}

/* Checkout entry: create the PayPal order for an existing local order (idempotent per order). */
export async function beginPaypalCheckout(order: Order, siteUrl: string): Promise<{ approveUrl: string }> {
  if (order.paypal_order_id) {
    /* Reuse a still-open PayPal order instead of creating a duplicate. */
    const probe = await paypal.verifyAndCapture(order.paypal_order_id, false).catch(() => null);
    if (probe && ['CREATED', 'APPROVED'].includes(probe.status)) {
      const approve = (probe.raw?.links ?? []).find((l: any) => l.rel === 'approve');
      if (approve?.href) return { approveUrl: approve.href };
    }
  }
  const created = await paypal.createCheckoutOrder({
    referenceId: order.id,
    amountCents: order.total_cents,
    currency: order.currency,
    description: `GameVerse order ${order.id.slice(0, 8)}`,
    returnUrl: `${siteUrl}/checkout/return?order=${order.id}`,
    cancelUrl: `${siteUrl}/checkout/cancel?order=${order.id}`
  });
  await exec(`UPDATE gameverse.orders SET paypal_order_id = $1, status = 'created', updated_at = now() WHERE id = $2`, [created.paypalOrderId, order.id]);
  return { approveUrl: created.approveUrl };
}

/* Server-side verification + idempotent fulfilment. Returns the final order status. */
export async function settleOrder(orderId: string): Promise<{ status: string; captureId: string | null; fulfilled: boolean }> {
  const data = await getOrderWithItems(orderId);
  if (!data) throw new Error('order-not-found');
  const { order } = data;
  if (['fulfilled', 'refunded'].includes(order.status)) return { status: order.status, captureId: null, fulfilled: order.status === 'fulfilled' };
  if (!order.paypal_order_id) throw new Error('no-paypal-order');

  const result = await paypal.verifyAndCapture(order.paypal_order_id, true);

  if (result.status === 'DECLINED' || result.status === 'VOIDED') {
    await exec(`UPDATE gameverse.orders SET status = 'failed', updated_at = now() WHERE id = $1 AND status NOT IN ('fulfilled', 'refunded')`, [order.id]);
    return { status: 'failed', captureId: null, fulfilled: false };
  }
  if (result.status !== 'COMPLETED' || !result.captureId) {
    return { status: order.status, captureId: result.captureId, fulfilled: false };
  }
  /* Amount integrity: PayPal capture must equal the server-computed total. */
  if (result.capturedCents !== order.total_cents || result.currency !== order.currency) {
    await exec(`UPDATE gameverse.orders SET status = 'failed', updated_at = now() WHERE id = $1 AND status NOT IN ('fulfilled', 'refunded')`, [order.id]);
    throw new Error('amount-mismatch');
  }
  return transaction(async (client) => {
    const locked = (await client.query<Order>(`SELECT * FROM gameverse.orders WHERE id = $1 FOR UPDATE`, [order.id])).rows[0];
    if (!locked) throw new Error('order-not-found');
    if (locked.status === 'refunded') return { status: 'refunded', captureId: result.captureId, fulfilled: false };
    const existing = (await client.query<{ order_id: string }>(`SELECT order_id FROM gameverse.payments WHERE paypal_capture_id = $1`, [result.captureId])).rows[0];
    if (existing && existing.order_id !== order.id) throw new Error('capture-already-used');
    if (!existing) {
      const inserted = await client.query(
        `INSERT INTO gameverse.payments (order_id, paypal_capture_id, status, amount_cents, currency, raw)
         VALUES ($1, $2, 'completed', $3, $4, $5) ON CONFLICT (paypal_capture_id) DO NOTHING RETURNING order_id`,
        [order.id, result.captureId, order.total_cents, order.currency, JSON.stringify(result.raw)]);
      if (!inserted.rowCount) throw new Error('capture-already-used');
    }
    await client.query(`UPDATE gameverse.orders SET status = 'paid', paid_at = COALESCE(paid_at, now()), updated_at = now() WHERE id = $1`, [order.id]);
    await client.query(
      `INSERT INTO gameverse.library_items (user_id, kind, product_id, granted_by_order)
       SELECT $1, 'purchase', product_id, $2 FROM gameverse.order_items WHERE order_id = $2
       ON CONFLICT (user_id, product_id) DO UPDATE SET
         granted_by_order = CASE WHEN gameverse.library_items.revoked_at IS NULL THEN gameverse.library_items.granted_by_order ELSE EXCLUDED.granted_by_order END,
         revoked_at = NULL, granted_at = now()`,
      [locked.user_id, order.id]);
    await client.query(`UPDATE gameverse.orders SET status = 'fulfilled', fulfilled_at = COALESCE(fulfilled_at, now()), updated_at = now() WHERE id = $1`, [order.id]);
    return { status: 'fulfilled', captureId: result.captureId, fulfilled: true };
  });
}

/* Refund: PayPal refund first, then revoke library access (history preserved). */
export async function refundOrder(orderId: string, reason: string): Promise<{ status: string }> {
  const order = await one<Order>(`SELECT * FROM gameverse.orders WHERE id = $1`, [orderId]);
  if (!order) throw new Error('order-not-found');
  if (order.status !== 'fulfilled' && order.status !== 'paid') throw new Error('not-refundable');
  const payment = await one<{ id: string; paypal_capture_id: string | null }>(
    `SELECT id, paypal_capture_id FROM gameverse.payments WHERE order_id = $1 AND status = 'completed' LIMIT 1`, [orderId]);
  if (!payment?.paypal_capture_id) throw new Error('no-capture');
  const r = await paypal.refundCapture(payment.paypal_capture_id, order.total_cents, order.currency);
  await transaction(async (client) => {
    await client.query(
      `INSERT INTO gameverse.refunds (payment_id, paypal_refund_id, amount_cents, currency, status, reason)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (paypal_refund_id) DO UPDATE SET status = EXCLUDED.status`,
      [payment.id, r.refundId, order.total_cents, order.currency, r.status === 'COMPLETED' ? 'completed' : r.status === 'PENDING' ? 'pending' : 'failed', reason]);
    if (r.status !== 'COMPLETED') return;
    await client.query(`UPDATE gameverse.payments SET status = 'refunded' WHERE id = $1`, [payment.id]);
    await client.query(`UPDATE gameverse.orders SET status = 'refunded', updated_at = now() WHERE id = $1`, [orderId]);
    // Preserve access when another fulfilled order for the product exists.
    await client.query(
      `UPDATE gameverse.library_items li SET
         granted_by_order = COALESCE((SELECT oi.order_id FROM gameverse.order_items oi JOIN gameverse.orders o ON o.id = oi.order_id
           WHERE o.user_id = li.user_id AND oi.product_id = li.product_id AND o.status = 'fulfilled' AND o.id <> $1 ORDER BY o.fulfilled_at DESC LIMIT 1), li.granted_by_order),
         revoked_at = CASE WHEN EXISTS (SELECT 1 FROM gameverse.order_items oi JOIN gameverse.orders o ON o.id = oi.order_id
           WHERE o.user_id = li.user_id AND oi.product_id = li.product_id AND o.status = 'fulfilled' AND o.id <> $1) THEN NULL ELSE now() END
       WHERE li.granted_by_order = $1`, [orderId]);
  });
  return { status: r.status };
}

export type LibraryItem = { id: number; kind: string; granted_at: string; revoked_at: string | null; product: ProductView };

export async function libraryFor(user: SessionUser, lang = 'en'): Promise<LibraryItem[]> {
  const rows = await q<any>(
    `SELECT li.id, li.kind, li.granted_at, li.revoked_at, p.*
       FROM gameverse.library_items li JOIN gameverse.products p ON p.id = li.product_id
      WHERE li.user_id = $1 AND li.revoked_at IS NULL
      ORDER BY li.granted_at DESC`, [user.id]);
  return rows.map((r) => ({ id: r.id, kind: r.kind, granted_at: r.granted_at, revoked_at: r.revoked_at, product: localize(r as Product, lang) }));
}
