/*
 * Single source of truth for every advertising surface on GameVerse.
 *
 * R134 (2026-10-29) — ads overhaul:
 *  - No hosting network, URL or creative is hardcoded in any component anymore.
 *  - Everything is opt-in through environment variables, so an unset variable
 *    always means "no ad, no request, no HTML" (never a placeholder).
 *  - Only https:// destinations are accepted; javascript:, data: and plain
 *    http:// links are rejected at parse time.
 *  - AdSense stays the primary, policy-safe revenue path; third-party networks
 *    (Axiom / Perch / TinyAdz) are enabled one by one via GV_AD_NETWORKS.
 */

export type SponsoredLink = {
  /** Short label shown on the card, e.g. "Hosting partner". */
  title: string;
  /** Destination, must be an absolute https:// URL. */
  href: string;
  /** Optional one-line description. */
  note?: string;
};

const isHttps = (value: unknown): value is string => {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && Boolean(url.hostname);
  } catch {
    return false;
  }
};

const parseJson = <T,>(raw: string | undefined, fallback: T): T => {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

const parseSlots = (raw: string | undefined): Record<string, string> => {
  const parsed = parseJson<Record<string, unknown>>(raw, {});
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (typeof value === 'string' && /^\d{6,}$/.test(value.trim())) {
      out[key] = value.trim();
    }
  }
  return out;
};

const parseSponsoredLinks = (raw: string | undefined): SponsoredLink[] => {
  const parsed = parseJson<unknown>(raw, []);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((item): item is SponsoredLink => {
      if (!item || typeof item !== 'object') return false;
      const candidate = item as SponsoredLink;
      return Boolean(candidate.title) && isHttps(candidate.href);
    })
    .slice(0, 2)
    .map((item) => ({
      title: String(item.title).slice(0, 80),
      href: item.href,
      note: item.note ? String(item.note).slice(0, 160) : undefined
    }));
};

const parseNetworks = (raw: string | undefined): Set<string> =>
  new Set(
    (raw ?? '')
      .split(',')
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean)
  );

export const adsense = {
  publisher: (process.env.NEXT_PUBLIC_ADSENSE_PUBLISHER ?? '').trim(),
  scriptEnabled: process.env.ADS_ENABLED === '1' && Boolean((process.env.NEXT_PUBLIC_ADSENSE_PUBLISHER ?? '').trim()),
  slots: parseSlots(process.env.NEXT_PUBLIC_GV_AD_SLOTS)
};

export const sponsoredLinks = parseSponsoredLinks(process.env.NEXT_PUBLIC_GV_SPONSORED_LINKS);

/** Networks the owner explicitly turned on: GV_AD_NETWORKS="axiom,perch,apitiny". */
export const enabledNetworks = parseNetworks(process.env.GV_AD_NETWORKS);

/** Master switch for every third-party ad tag (AdSense excluded). */
export const thirdPartyAdsConfigured = enabledNetworks.size > 0;

export const networkEnabled = (name: 'axiom' | 'perch' | 'apitiny'): boolean => enabledNetworks.has(name);

/**
 * Routes that must never show advertising: live gameplay, authentication,
 * account, admin, developer, offline and API surfaces.
 */
const AD_FREE_PREFIXES = [
  '/play',
  '/login',
  '/register',
  '/profile',
  '/forgot-password',
  '/reset-password',
  '/verify',
  '/offline',
  '/admin',
  '/dev',
  '/developers',
  '/api'
];

export const isAdFreeRoute = (path: string): boolean =>
  AD_FREE_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));

/**
 * Server-side gate used by the root layout. Returns whether any advertising
 * (AdSense, sponsored card or third-party tag) may render for this request.
 */
export function adGate(input: {
  path: string;
  granted: boolean;
  userAgent: string;
  adFreeMember?: boolean;
}): { allowed: boolean; adsense: boolean; sponsors: boolean; networks: boolean } {
  const allowed =
    !input.adFreeMember &&
    input.granted &&
    !/GameVerseApp\//i.test(input.userAgent) &&
    !isAdFreeRoute(input.path);
  return {
    allowed,
    adsense: allowed && adsense.scriptEnabled,
    sponsors: allowed && sponsoredLinks.length > 0,
    networks: allowed && thirdPartyAdsConfigured
  };
}
