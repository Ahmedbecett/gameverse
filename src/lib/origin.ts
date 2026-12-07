/* Domain orchestration for the verified custom-domain deployment.
 *
 * The canonical origin is env-driven via NEXT_PUBLIC_SITE_URL (with SITE_URL
 * as fallback). Now that https://gameverse.dpdns.org is active with Let's
 * Encrypt HTTPS on Vercel, setting NEXT_PUBLIC_SITE_URL=https://gameverse.dpdns.org
 * makes it the primary origin for canonical tags, sitemaps, OG, JSON-LD and
 * PayPal callbacks, and arms the permanent 308 redirect from the legacy
 * Vercel subdomain.
 */
export const FALLBACK_ORIGIN = 'https://gameverse-henna.vercel.app';
export const CUSTOM_ORIGIN = 'https://gameverse.dpdns.org';

const CUSTOM_HOST = new URL(CUSTOM_ORIGIN).host;
const FALLBACK_HOST = new URL(FALLBACK_ORIGIN).host;

export function canonicalOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.SITE_URL ?? FALLBACK_ORIGIN;
  return configured.replace(/\/$/, '');
}

/* True when the verified custom domain is the active canonical origin. */
export function customDomainIsPrimary(): boolean {
  return canonicalOrigin() === CUSTOM_ORIGIN;
}

export function legacyHost(hostHeader: string | null): boolean {
  const host = (hostHeader ?? '').split(':')[0].toLowerCase();
  return host === FALLBACK_HOST && customDomainIsPrimary();
}

export function canonicalHost(): string {
  return customDomainIsPrimary() ? CUSTOM_HOST : FALLBACK_HOST;
}
