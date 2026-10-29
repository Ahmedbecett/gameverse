/*
 * R135 (2026-10-29) — third-party ad partners (Adsterra-style tags: bauval.org …)
 *
 * Design rules enforced here:
 *  1. The raw tag (script URL + container id) is NEVER hardcoded and never sent
 *     to the client as markup: the script tag loads only inside a same-origin
 *     route (/partner-frame) that is embedded in a sandboxed iframe.
 *  2. Sandboxing: allow-scripts + allow-popups, but NOT allow-top-navigation and
 *     NOT allow-same-origin. A tag that tries to redirect or take over the
 *     GameVerse tab simply cannot; it gets an opaque origin and no access to
 *     cookies, storage, DOM or the account session.
 *  3. Same server gate as every other ad surface (consent, native shell,
 *     ad-free routes) — see adGate().
 *  4. AdSense and third-party tags never load on the same page unless the owner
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
      routes: Array.isArray(item.routes) ? item.routes.map(String).slice(0, 40) : []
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
