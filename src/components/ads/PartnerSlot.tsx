import { cookies, headers } from 'next/headers';
import { adGate } from '@/lib/ads';
import { adMode, pagePartnersFor, partnerForPage } from '@/lib/adPartners';
import PartnerFrame from '@/components/ads/PartnerFrame';
import PagePartnerTag from '@/components/ads/PagePartnerTag';

const EEA = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE',
  'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS',
  'LI', 'NO', 'GB', 'CH'
]);

/*
 * R137 — the single third-party partner surface (replaces R135's PartnerZone).
 *
 * Decides per request which partner (if any) runs on this path and HOW:
 *  - placement "page"  → <PagePartnerTag /> injects the network script once,
 *    client-side, after load (Monetag in-page push / vignette / popunder).
 *  - placement "frame" → the sandboxed <PartnerFrame /> iframe (banner-style).
 *
 * The same server gates as every other ad surface apply: GV_AD_MODE, the
 * partner's own route allow-list, EEA consent, the native shell user agent and
 * the ad-free routes. Being a server component, nothing reaches the HTML
 * unless every gate passes — no duplicate placements are possible because
 * this is the ONLY place a partner tag can render from.
 */
export default async function PartnerSlot({ className = '' }: { className?: string }) {
  if (adMode !== 'partner' && adMode !== 'split' && adMode !== 'mixed') return null;

  const requestHeaders = await headers();
  const path = requestHeaders.get('x-gv-path') ?? '';
  const partner = partnerForPage(path);
  if (!partner) return null;

  const country = (requestHeaders.get('x-vercel-ip-country') ?? '').toUpperCase();
  const saved = (await cookies()).get('gv_consent')?.value;
  const granted = saved === 'granted' || (!EEA.has(country) && saved !== 'denied');

  const gate = adGate({
    path,
    granted,
    userAgent: requestHeaders.get('user-agent') ?? ''
  });
  if (!gate.allowed) return null;

  if (partner.placement === 'page') {
    return (
      <>
        {pagePartnersFor(path).map((p) => (
          <PagePartnerTag key={p.name} src={p.src} attrs={p.attrs} tagId={p.name} />
        ))}
      </>
    );
  }
  return <PartnerFrame partner={partner.name} path={path} height={partner.height} />;
}
