'use client';
/* G1 — Add to cart (client). Stores only ids/quantities; the server owns all pricing. */
import { useState } from 'react';
import { addToCart } from './cart';

export default function AddToCartButton({ productId, label }: { productId: number; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn ghost small"
      data-testid="add-to-cart"
      onClick={() => { addToCart(productId); setDone(true); setTimeout(() => setDone(false), 1500); }}
    >
      {done ? '✓' : label}
    </button>
  );
}
