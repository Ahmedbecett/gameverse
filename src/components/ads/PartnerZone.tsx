import { cookies, headers } from 'next/headers';
import { adGate } from '@/lib/ads';
import { adMode, partnerForPath } from '@/lib/adPartners';
import PartnerFrame from './PartnerFrame';

const EEA = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE',
  'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS',
  'LI', 'NO', 'GB', 'CH'
]);

/*
 * R135 — a third-party ad network slot (Adsterra-style tag).
 *
 * The tag never runs inside a GameVerse document: this renders a same-origin
 * /partner-frame iframe with a sandbox that gives it scripts and popups but no
 * same-origin access and no top-navigation. Result: the page, the session and
 * the tab stay under the owner's control even if the network misbehaves.
 *
 * Server gate: consent (Consent Mode v2 state) + not the native shell +
 * not an ad-free route + GV_AD_MODE allows partners + the route is in the
 * partner's own allow-list.
 */
export default async function PartnerZone({ className = '' }: { className?: string }) {
  if (adMode !== 'partner' && adMode !== 'split' && adMode !== 'mixed') return null;

  const requestHeaders = await headers();
  const path = requestHeaders.get('x-gv-path') ?? '';
  const partner = partnerForPath(path);
  if (!partner) return null;

  const country = (requestHeaders.get('x-vercel-ip-country') ?? '').toUpperCase();
  const saved = (await cookies()).get('gv_consent')?.value;
  const granted = saved === 'granted' || (!EEA.has(country) && saved !== 'denied');

  const gate = adGate({ path, granted, userAgent: requestHeaders.get('user-agent') ?? '' });
  if (!gate.allowed) return null;

  /* The client component collapses the whole shell when the network paints nothing. */
  return <PartnerFrame partner={partner.name} path={path} height={partner.height} />;
}
