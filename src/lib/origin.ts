/* Domain orchestration for the staged custom-domain rollout.
 *
 * The canonical origin is env-driven. While the custom domain is pending DNS
 * verification it must NOT be used for links, canonical tags or redirects;
 * the verified Vercel origin keeps serving the live site. Once Vercel reports
 * the custom domain verified, setting NEXT_PUBLIC_SITE_URL to that origin
 * makes the app switch over and activates the permanent old-origin redirect.
 */
export const FALLBACK_ORIGIN = 'https://gameverse-henna.vercel.app';
export const CUSTOM_ORIGIN = 'https://gamevers.is-pro.dev';

const CUSTOM_HOST = new URL(CUSTOM_ORIGIN).host;
const FALLBACK_HOST = new URL(FALLBACK_ORIGIN).host;

export function canonicalOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.SITE_URL ?? FALLBACK_ORIGIN;
  return configured.replace(/\/$/, '');
}

/* True only after the custom domain has been made the env-driven canonical
   origin. Until then the old Vercel host serves the site normally. */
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
