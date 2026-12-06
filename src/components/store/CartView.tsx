'use client';
/* G1 — cart view. Product data (and therefore all prices) is fetched from the server API;
   the local cart holds ids + quantities only. */
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { getCart, saveCart, clearCart, type CartLine } from './cart';
import { useCartCheckout } from './BuyButton';
import { formatMoney } from '@/lib/money';

type P = { id: number; slug: string; title: string; cover_image: string; price_cents: number; currency: string; localized?: { title?: string } };

export default function CartView({ labels }: { labels: { title: string; empty: string; checkout: string; notConfigured: string; total: string; remove: string; clear: string } }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [products, setProducts] = useState<P[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const checkout = useCartCheckout();

  useEffect(() => {
    setLines(getCart());
    const sync = () => setLines(getCart());
    window.addEventListener('gv-cart-changed', sync);
    fetch('/api/store/products').then((r) => r.json()).then((j) => setProducts(j.products ?? []));
    return () => window.removeEventListener('gv-cart-changed', sync);
  }, []);

  const updateQty = (productId: number, delta: number) => {
    const next = getCart()
      .map((l) => (l.productId === productId ? { ...l, qty: Math.min(10, l.qty + delta) } : l))
      .filter((l) => l.qty > 0);
    saveCart(next);
    setLines(next);
  };

  const joined = useMemo(
    () => lines.map((l) => ({ line: l, product: products.find((p) => p.id === l.productId) })).filter((x) => x.product),
    [lines, products]
  );
  const total = joined.reduce((a, x) => a + (x.product!.price_cents * x.line.qty), 0);
  const currency = joined[0]?.product?.currency ?? 'USD';

  return (
    <div data-testid="cart-view">
      {joined.length === 0 ? (
        <p className="mut mt-4">{labels.empty} <Link href="/store" className="btn ghost small" style={{ marginInlineStart: 8 }}>{labels.title}</Link></p>
      ) : (
        <>
          <div className="panel mt-4 divide-y" style={{ borderColor: 'var(--line)' }}>
            {joined.map(({ line, product }) => (
              <div key={line.productId} className="flex flex-wrap items-center gap-3 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={product!.cover_image || '/covers/fallback.svg'} alt="" width={72} height={40} style={{ width: 72, height: 40, objectFit: 'cover', borderRadius: 6 }} />
                <Link href={`/store/${product!.slug}`} className="flex-1 font-bold" style={{ color: 'var(--text)' }}>{product!.localized?.title ?? product!.title}</Link>
                <div className="flex items-center gap-1">
                  <button type="button" className="btn ghost small" onClick={() => updateQty(line.productId, -1)} aria-label="-">−</button>
                  <span className="px-2 font-bold" style={{ fontSize: 13 }}>{line.qty}</span>
                  <button type="button" className="btn ghost small" onClick={() => updateQty(line.productId, 1)} aria-label="+">+</button>
                </div>
                <strong>{formatMoney(product!.price_cents * line.qty, product!.currency)}</strong>
                <button type="button" className="btn ghost small" aria-label={labels.remove}
                  onClick={() => { saveCart(getCart().filter((l) => l.productId !== line.productId)); setLines(getCart()); }}>✕</button>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <div className="text-xl font-extrabold">{labels.total}: {formatMoney(total, currency)}</div>
            <button type="button" className="btn green" data-testid="cart-checkout" disabled={busy}
              onClick={async () => { setBusy(true); const e = await checkout(); if (e === 'payments-not-configured') setError(labels.notConfigured); else if (e) setError(e); setBusy(false); }}>
              {busy ? '…' : labels.checkout}
            </button>
            <button type="button" className="btn ghost small" onClick={() => { clearCart(); setLines([]); }}>{labels.clear}</button>
          </div>
          {error ? <p className="mut mt-2" role="alert" data-testid="cart-error">{error}</p> : null}
        </>
      )}
    </div>
  );
}
