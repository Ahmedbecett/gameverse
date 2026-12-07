/* Affiliate / referral program — pure commission math and code rules.
   Headless-testable; persistence lives in API routes. */

export type AffiliateTier = {
  id: 'starter' | 'bronze' | 'silver' | 'gold';
  /** basis points of sale price (100 bp = 1%) */
  commissionBps: number;
  minMonthlySales: number;
};

export const TIERS: AffiliateTier[] = [
  { id: 'starter', commissionBps: 500, minMonthlySales: 0 },
  { id: 'bronze', commissionBps: 800, minMonthlySales: 5 },
  { id: 'silver', commissionBps: 1200, minMonthlySales: 20 },
  { id: 'gold', commissionBps: 1500, minMonthlySales: 50 }
];

export const PAYOUT_MIN_CENTS = 2500;      // $25 minimum payout
export const PAYOUT_WINDOW_DAYS = 30;      // rolling attribution window
export const COOKIE_DAYS = 30;

/** Validate a referral code format: gv_ + 8 alphanumerics. */
export function isValidRefCode(code: unknown): code is string {
  return typeof code === 'string' && /^gv_[a-z0-9]{8}$/.test(code);
}

/** Normalize user input into a valid code or null. */
export function normalizeRefCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().toLowerCase().replace(/\s+/g, '');
  return isValidRefCode(s) ? s : null;
}

/** Deterministic code derivation from a user id (stable across devices). */
export function refCodeFor(userId: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < userId.length; i++) {
    h = Math.imul(h ^ userId.charCodeAt(i), 0x01000193) >>> 0;
  }
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  let x = h;
  for (let i = 0; i < 8; i++) {
    out += alphabet[x % alphabet.length];
    x = Math.floor(x / alphabet.length) + (i + 1) * 7919;
  }
  return `gv_${out}`;
}

export function tierFor(monthlySales: number): AffiliateTier {
  let best = TIERS[0];
  for (const t of TIERS) {
    if (monthlySales >= t.minMonthlySales) best = t;
  }
  return best;
}

/** Commission for a sale in cents, rounded down. */
export function commissionCents(priceCents: number, tier: AffiliateTier): number {
  if (!Number.isFinite(priceCents) || priceCents <= 0) return 0;
  return Math.floor((priceCents * tier.commissionBps) / 10_000);
}

/** Whether an attribution still counts (click within window). */
export function attributionValid(clickedAt: number, purchasedAt: number, now = Date.now()): boolean {
  if (!Number.isFinite(clickedAt) || !Number.isFinite(purchasedAt)) return false;
  if (purchasedAt < clickedAt) return false;
  if (purchasedAt - clickedAt > PAYOUT_WINDOW_DAYS * 86_400_000) return false;
  // purchase must be recent enough that the window hasn't fully expired
  return now - clickedAt <= PAYOUT_WINDOW_DAYS * 86_400_000;
}

/** Self-referral guard. */
export function isSelfReferral(affiliateId: string, buyerId: string): boolean {
  return affiliateId === buyerId;
}

export type PayoutState =
  | { status: 'below_minimum'; remainingCents: number }
  | { status: 'ready'; amountCents: number };

export function payoutState(pendingCents: number): PayoutState {
  if (pendingCents < PAYOUT_MIN_CENTS) {
    return { status: 'below_minimum', remainingCents: PAYOUT_MIN_CENTS - pendingCents };
  }
  return { status: 'ready', amountCents: pendingCents };
}

/** Rolling 30-day stats used by the affiliate dashboard. */
export function summarize(stats: {
  clicks: number;
  signups: number;
  sales: number;
  revenueCents: number;
  commissionCents: number;
}): {
  ctr: number;          // clicks → signups
  conv: number;         // signups → sales
  epcCents: number;     // earnings per click
  aovCents: number;     // average order value
} {
  const ctr = stats.clicks > 0 ? stats.signups / stats.clicks : 0;
  const conv = stats.signups > 0 ? stats.sales / stats.signups : 0;
  const epcCents = stats.clicks > 0 ? stats.commissionCents / stats.clicks : 0;
  const aovCents = stats.sales > 0 ? stats.revenueCents / stats.sales : 0;
  return {
    ctr: Math.round(ctr * 1000) / 1000,
    conv: Math.round(conv * 1000) / 1000,
    epcCents: Math.round(epcCents),
    aovCents: Math.round(aovCents)
  };
}
