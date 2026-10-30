/*
 * R135 (2026-10-29) — third-party ad partners (Adsterra-style tags: bauval.org …)
 * R137 (2026-10-29) — Monetag-style page tags: `placement` + `attrs`.
 *
 * Design rules enforced here:
 *  1. The raw tag (script URL + container id) is NEVER hardcoded and never sent
 *     to the client as markup: a `frame` partner's script tag loads only inside
 *     a same-origin route (/partner-frame) embedded in a sandboxed iframe.
 *  2. Sandboxing: allow-scripts + allow-popups, but NOT allow-top-navigation and
 *     NOT allow-same-origin. A tag that tries to redirect or take over the
 *     GameVerse tab simply cannot; it gets an opaque origin and no access to
 *     cookies, storage, DOM or the account session.
 *  3. R137: networks whose formats live in the page itself (Monetag in-page
 *     push / vignette / popunder) cannot run in an opaque-origin frame — they
 *     need IndexedDB/localStorage/screen metrics. Those partners declare
 *     `placement: "page"` and are injected once, after load, by
 *     <PagePartnerTag /> — still behind the consent + route + mode gates, and
 *     the CSP relaxes ONLY on their declared routes (see middleware.ts).
 *  4. Same server gate as every other ad surface (consent, native shell,
 *     ad-free routes) — see adGate().
 *  5. AdSense and third-party tags never load on the same page unless the owner
 *     explicitly opts into mixed mode (GV_AD_MODE=mixed). Default = "split".
 */

export type AdPartner = {
  name: string;
  /** Script URL served by the network. */
  src: string;
  /** Container id that the network tag writes into (e.g. container-<hash>). */
  container: string;
  /** Iframe height in px. */
  height: number;
  /** Routes where this partner may render (prefix match). */
  routes: string[];
  /** Optional network-specific options (validated, max 12 keys). */
  options?: Record<string, string | number | boolean>;
  /**
   * R137 — how the tag runs:
   *  - "frame": sandboxed iframe via /partner-frame (banner-style formats).
   *  - "page": injected once into the page after load (push/vignette/popunder).
   * Anything else falls back to "frame".
   */
  placement: 'frame' | 'page';
  /** R137 — extra attributes for the injected script tag (e.g. data-zone). */
  attrs?: Record<string, string>;
};

const httpsOnly = (value: unknown): string => {
  if (typeof value !== 'string') return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname ? url.toString() : '';
  } catch {
    return '';
  }
};

const parseOptions = (value: unknown): Record<string, string | number | boolean> | undefined => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const out: Record<string, string | number | boolean> = {};
  for (const [key, raw] of Object.entries(value).slice(0, 12)) {
    if (!/^[A-Za-z0-9_]{1,32}$/.test(key)) continue;
    if (typeof raw === 'string') out[key] = raw.slice(0, 120);
    else if (typeof raw === 'number' && Number.isFinite(raw)) out[key] = raw;
    else if (typeof raw === 'boolean') out[key] = raw;
  }
  return Object.keys(out).length > 0 ? out : undefined;
};

const parseAttrs = (value: unknown): Record<string, string> | undefined => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const out: Record<string, string> = {};
  for (const [key, raw] of Object.entries(value).slice(0, 8)) {
    if (!/^[a-z][a-z0-9-]{1,32}$/.test(key)) continue;
    if (typeof raw === 'string' || typeof raw === 'number' || typeof raw === 'boolean') {
      out[key] = String(raw).slice(0, 120);
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
};

const parsePartners = (raw: string | undefined): AdPartner[] => {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => ({
      name: String(item.name ?? '').slice(0, 40),
      src: httpsOnly(item.src),
      container: String(item.container ?? '').slice(0, 120),
      height: Math.min(600, Math.max(60, Number(item.height) || 250)),
      routes: Array.isArray(item.routes) ? item.routes.map(String).slice(0, 40) : [],
      options: parseOptions(item.options),
      placement: item.placement === 'page' ? ('page' as const) : ('frame' as const),
      attrs: parseAttrs(item.attrs)
    }))
    .filter((p) => p.name && p.src && p.container && p.routes.length > 0);
};

export const adPartners = parsePartners(process.env.GV_AD_PARTNERS);

/** adsense (only AdSense) · partner (only third-party) · split (per route) · mixed (both) */
export const adMode = (process.env.GV_AD_MODE ?? 'split').trim().toLowerCase();

const routeMatches = (path: string, routes: string[]): boolean =>
  routes.some((route) => path === route || (route !== '/' && path.startsWith(`${route}/`)));

/** Partner allowed on this path by its own route allow-list. */
export const partnerForPath = (path: string): AdPartner | undefined =>
  adPartners.find((partner) => routeMatches(path, partner.routes));

export const partnerById = (id: string): AdPartner | undefined =>
  adPartners.find((partner) => partner.name === id);

/**
 * Route-level split so AdSense and a third-party tag never compete on the same
 * page unless the owner explicitly asks for mixed mode.
 */
export const partnerAllowedOn = (path: string): boolean =>
  (adMode === 'partner' || adMode === 'split' || adMode === 'mixed') && Boolean(partnerForPath(path));

export const adsenseAllowedOn = (path: string): boolean => {
  if (adMode === 'adsense') return true;
  if (adMode === 'mixed') return true;
  if (adMode === 'partner') return false;
  /* split (default): AdSense keeps every eligible page that has no partner tag */
  return !partnerForPath(path);
};

/** R137 — every page-placement partner whose routes cover this path. */
export const pagePartnersFor = (path: string): AdPartner[] =>
  adPartners.filter((partner) => partner.placement === 'page' && routeMatches(path, partner.routes));

/**
 * R137 — the partner that owns this path, if any: a page-placement partner
 * wins over a frame partner (the page formats are the point of R137).
 */
export const partnerForPage = (path: string): AdPartner | undefined =>
  pagePartnersFor(path)[0] ??
  adPartners.find((partner) => partner.placement !== 'page' && routeMatches(path, partner.routes));
