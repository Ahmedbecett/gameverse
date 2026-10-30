/* G1 — money helpers. All platform amounts are integer cents internally (no floats).
   Decimal strings are produced ONLY at the PayPal API boundary. */

export type Money = { cents: number; currency: string };

export function centsToDecimal(cents: number): string {
  if (!Number.isInteger(cents) || cents < 0) throw new Error(`invalid cents: ${cents}`);
  return (cents / 100).toFixed(2);
}

export function decimalToCents(value: string): number {
  const n = Math.round(Number(value) * 100);
  if (!Number.isFinite(n) || n < 0) throw new Error(`invalid decimal amount: ${value}`);
  return n;
}

export function formatMoney(cents: number, currency = 'USD', lang = 'en'): string {
  try {
    return new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : lang === 'fr' ? 'fr-FR' : 'en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2
    }).format(cents / 100);
  } catch {
    return `$${centsToDecimal(cents)}`;
  }
}

export function discountPct(priceCents: number, compareAtCents: number | null): number {
  if (!compareAtCents || compareAtCents <= priceCents) return 0;
  return Math.round((1 - priceCents / compareAtCents) * 100);
}

export function sumItems(items: { unitCents: number; qty: number }[]): number {
  return items.reduce((a, it) => a + it.unitCents * it.qty, 0);
}
