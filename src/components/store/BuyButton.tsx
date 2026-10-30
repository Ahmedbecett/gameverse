'use client';
/* G1 — Buy Now / checkout trigger. Sends ONLY product ids + quantities.
   The server recomputes totals and returns the PayPal approval URL (full-page redirect). */
import { useState } from 'react';
import { addToCart, getCart } from './cart';

export default function BuyButton({ productId, label, notConfigured, signInHint, signedIn }: {
  productId: number; label: string; notConfigured: string; signInHint: string; signedIn: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run(items: { productId: number; qty: number }[]) {
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/store/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items }) });
      const j = await res.json();
      if (res.status === 503) { setError(notConfigured); return; }
      if (res.status === 401) { window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`; return; }
      if (!res.ok || !j.approveUrl) { setError(j?.error ?? 'checkout-failed'); return; }
      window.location.href = j.approveUrl;
    } catch { setError('network-error'); } finally { setBusy(false); }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="btn green" data-testid="buy-now" disabled={busy}
        onClick={() => run([{ productId, qty: 1 }])}>
        {busy ? '…' : label}
      </button>
      {error ? <span className="mut" role="alert" data-testid="checkout-error">{error}</span> : null}
      {!signedIn ? <span className="mut" style={{ fontSize: 12 }}>{signInHint}</span> : null}
    </div>
  );
}

export function useCartCheckout() {
  return async function checkoutCart(): Promise<string | null> {
    const items = getCart();
    if (!items.length) return 'empty-cart';
    const res = await fetch('/api/store/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items }) });
    const j = await res.json();
    if (res.ok && j.approveUrl) { window.location.href = j.approveUrl; return null; }
    return j?.error ?? 'checkout-failed';
  };
}
