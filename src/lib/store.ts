/* G1 — premium store core. Prices are ALWAYS recomputed server-side from the products
   table; client-supplied totals are ignored. Fulfilment is idempotent (unique capture id). */
import { one, q, exec, transaction } from './db';
import type { SessionUser } from './auth';
import { discountPct, sumItems } from './money';
import * as paypal from './paypal';

export type Product = {
  id: number; slug: string; kind: string; title: string; description: string; i18n: any;
  cover_image: string; price_cents: number; compare_at_cents: number | null; currency: string;
  game_id: number | null; game_slug?: string | null; delivery: string; metadata: any; status: string;
};

export type ProductView = Product & { discount_pct: number; localized?: { title?: string; description?: string } };

const SEED_PRODUCTS = [
  {
    slug: 'gameverse-originals-ultimate-bundle',
    kind: 'bundle',
    title: 'GameVerse Originals — Ultimate Supporter Bundle',
    description: 'Unlock the collector edition across all 26 in-house GameVerse Studio originals with permanent cloud library entitlement and studio supporter emblem.',
    cover_image: '/covers/pixel-trail.webp',
    price_cents: 999,
    compare_at_cents: 1499,
    game_slug: 'pixel-trail',
    i18n: {
      ar: {
        title: 'حزمة ألعاب GameVerse الأصلية المتكاملة',
        description: 'إصدار الداعمين الكامل لجميع ألعاب استوديو GameVerse الـ 26 الأصلية مع حفظ سحابي دائم في مكتبتك الرقمية.'
      },
      fr: {
        title: 'Pack Intégral GameVerse Originals',
        description: 'Édition collector regroupant les 26 créations originales de GameVerse Studio avec accès permanent dans votre bibliothèque.'
      },
      es: {
        title: 'Paquete Definitivo GameVerse Originals',
        description: 'Edición coleccionista de los 26 juegos originales de GameVerse Studio con entrega instantánea en tu biblioteca.'
      }
    }
  },
  {
    slug: 'season-1-arena-pass',
    kind: 'season_pass',
    title: 'Season 1 Competitive Arena Pass',
    description: 'Official seasonal supporter pass for Daily Challenges and competitive GameVerse arcade & strategy leaderboards.',
    cover_image: '/covers/dune-duel.webp',
    price_cents: 499,
    compare_at_cents: 699,
    game_slug: 'dune-duel',
    i18n: {
      ar: {
        title: 'تذكرة الموسم الأول التنافسية — Arena Pass',
        description: 'التذكرة الموسمية الرسمية لدعم التحديات اليومية ومنافسات الصدارة في ألعاب الأركيد والاستراتيجية.'
      },
      fr: {
        title: 'Passe Arène Compétitive — Saison 1',
        description: 'Passe saisonnier officiel pour les défis quotidiens et les classements compétitifs GameVerse.'
      },
      es: {
        title: 'Pase de Temporada 1 — Arena Competitiva',
        description: 'Pase oficial de temporada para desafíos diarios y clasificaciones competitivas.'
      }
    }
  },
  {
    slug: 'nova-horde-nebula-expansion',
    kind: 'dlc',
    title: 'Starbound Survivors — Nebula Expansion Pack',
    description: 'Digital supporter expansion celebrating Starbound Survivors with deep-space artwork and instant cloud library unlocks.',
    cover_image: '/covers/nova-horde.webp',
    price_cents: 299,
    compare_at_cents: 399,
    game_slug: 'nova-horde',
    i18n: {
      ar: {
        title: 'إضافة السديم — توسعة Starbound Survivors',
        description: 'إضافة رقمية داعمة للعبة البقاء الفضائية مع تسليم فوري ومباشر إلى مكتبتك الشخصية.'
      },
      fr: {
        title: 'Extension Nébuleuse — Starbound Survivors',
        description: 'Pack d’extension numérique avec livraison instantanée dans votre bibliothèque.'
      }
    }
  },
  {
    slug: 'rune-bastion-citadel-pack',
    kind: 'dlc',
    title: 'Rune Bastion — Citadel Commander DLC',
    description: 'Tactical supporter expansion for Rune Bastion tower defense enthusiasts — verified server pricing and instant library delivery.',
    cover_image: '/covers/rune-bastion.webp',
    price_cents: 249,
    compare_at_cents: null,
    game_slug: 'rune-bastion',
    i18n: {
      ar: {
        title: 'حزمة قائد القلعة — إضافة Rune Bastion',
        description: 'توسعة تكتيكية مخصصة لعشاق الدفاع عن الأبراج في Rune Bastion مع تفعيل فوري في مكتبتك.'
      },
      fr: {
        title: 'Pack Commandant de Citadelle — Rune Bastion',
        description: 'Extension tactique pour Rune Bastion livrée instantanément dans votre bibliothèque.'
      }
    }
  },
  {
    slug: 'neon-lane-cyber-cosmetics',
    kind: 'cosmetic',
    title: 'Neon Lane — Cyber Overdrive Cosmetic Pack',
    description: 'Synthwave neon collector pack supporting GameVerse Studio original arcade racers.',
    cover_image: '/covers/neon-lane.webp',
    price_cents: 199,
    compare_at_cents: 299,
    game_slug: 'neon-lane',
    i18n: {
      ar: {
        title: 'حزمة النيون السايبر التجميلية — Neon Lane',
        description: 'حزمة تجميلية بطابع النيون المستقبلي لدعم ألعاب السباق الأصلية من استوديو GameVerse.'
      },
      fr: {
        title: 'Pack Cosmétique Cyber Overdrive — Neon Lane',
        description: 'Pack collector néon synthwave soutenant les jeux d’arcade originaux GameVerse.'
      }
    }
  },
  {
    slug: 'star-siege-supporter-edition',
    kind: 'game',
    title: 'Star Siege — Studio Collector Edition',
    description: 'Collector digital edition of GameVerse Studio’s arcade space shooter with permanent library ownership.',
    cover_image: '/covers/star-siege.webp',
    price_cents: 349,
    compare_at_cents: 499,
    game_slug: 'star-siege',
    i18n: {
      ar: {
        title: 'إصدار المقتنين — Star Siege Studio Edition',
        description: 'النسخة الرقمية الخاصة من لعبة القتال الفضائي الأصلية مع ملكية دائمة في مكتبتك على المنصة.'
      },
      fr: {
        title: 'Star Siege — Édition Collector Studio',
        description: 'Édition numérique collector du jeu de tir spatial original GameVerse Studio.'
      }
    }
  }
];

let storeCatalogEnsured: Promise<void> | null = null;
export async function ensureDefaultStoreCatalog(): Promise<void> {
  if (!storeCatalogEnsured) {
    storeCatalogEnsured = (async () => {
      const existing = await one<{ n: number }>(`SELECT count(*)::int AS n FROM gameverse.products`);
      if ((existing?.n ?? 0) > 0) {
        /* Upgrade any seeded .png/.jpg store covers in live DB to 16:9 .webp + 26 Originals copy */
        await exec(
          `UPDATE gameverse.products
              SET cover_image = regexp_replace(cover_image, '\\.(png|jpg)$', '.webp'),
                  description = replace(description, '17 in-house', '26 in-house'),
                  updated_at = now()
            WHERE slug = ANY($1::text[]) AND (cover_image ~ '\\.(png|jpg)$' OR description LIKE '%17 in-house%')`,
          [SEED_PRODUCTS.map((p) => p.slug)]
        );
        return;
      }
      for (const item of SEED_PRODUCTS) {
        const game = await one<{ id: number }>(`SELECT id FROM gameverse.games WHERE slug = $1 LIMIT 1`, [item.game_slug]);
        await exec(
          `INSERT INTO gameverse.products (slug, kind, title, description, i18n, cover_image, price_cents, compare_at_cents, currency, game_id, delivery, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'USD', $9, 'library', 'published')
           ON CONFLICT (slug) DO NOTHING`,
          [item.slug, item.kind, item.title, item.description, JSON.stringify(item.i18n), item.cover_image, item.price_cents, item.compare_at_cents, game?.id ?? null]
        );
      }
    })().catch(() => { storeCatalogEnsured = null; });
  }
  await storeCatalogEnsured;
}

function localize(p: Product, lang: string): ProductView {
  const loc = (p.i18n ?? {})[lang] ?? {};
  return { ...p, discount_pct: discountPct(p.price_cents, p.compare_at_cents), localized: loc };
}

export async function listPublishedProducts(lang = 'en'): Promise<ProductView[]> {
  await ensureDefaultStoreCatalog();
  const rows = await q<Product>(
    `SELECT p.*, g.slug AS game_slug
       FROM gameverse.products p
       LEFT JOIN gameverse.games g ON g.id = p.game_id
      WHERE p.status = 'published'
      ORDER BY p.created_at DESC, p.id ASC`
  );
  return rows.map((r) => localize(r, lang));
}

export async function getProductBySlug(slug: string, lang = 'en'): Promise<ProductView | null> {
  await ensureDefaultStoreCatalog();
  const r = await one<Product>(
    `SELECT p.*, g.slug AS game_slug
       FROM gameverse.products p
       LEFT JOIN gameverse.games g ON g.id = p.game_id
      WHERE p.slug = $1 AND p.status = 'published'`,
    [slug]
  );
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
    `SELECT li.id, li.kind, li.granted_at, li.revoked_at, p.*, g.slug AS game_slug
       FROM gameverse.library_items li
       JOIN gameverse.products p ON p.id = li.product_id
       LEFT JOIN gameverse.games g ON g.id = p.game_id
      WHERE li.user_id = $1 AND li.revoked_at IS NULL
      ORDER BY li.granted_at DESC`, [user.id]);
  return rows.map((r) => ({ id: r.id, kind: r.kind, granted_at: r.granted_at, revoked_at: r.revoked_at, product: localize(r as Product, lang) }));
}
