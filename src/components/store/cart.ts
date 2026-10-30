/* G1 — client-side cart (ids + quantities ONLY). Prices are always re-read from the
   server; the cart never stores or sends money values. */
export type CartLine = { productId: number; qty: number };
const KEY = 'gv_cart_v1';

export function getCart(): CartLine[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((l: any) => Number.isInteger(l?.productId) && Number.isInteger(l?.qty)).slice(0, 20) : [];
  } catch { return []; }
}

export function saveCart(lines: CartLine[]): void {
  localStorage.setItem(KEY, JSON.stringify(lines.slice(0, 20)));
  window.dispatchEvent(new Event('gv-cart-changed'));
}

export function addToCart(productId: number, qty = 1): CartLine[] {
  const lines = getCart();
  const line = lines.find((l) => l.productId === productId);
  if (line) line.qty = Math.min(10, line.qty + qty);
  else lines.push({ productId, qty });
  saveCart(lines);
  return lines;
}

export function clearCart(): void { saveCart([]); }
export function cartCount(): number { return getCart().reduce((a, l) => a + l.qty, 0); }
