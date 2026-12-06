import { cookies, headers } from 'next/headers';
import { adGate, adsense } from '@/lib/ads';
import { adsenseAllowedOn } from '@/lib/adPartners';
import { currentUser, SESSION_COOKIE } from '@/lib/auth';
import { hasBenefit } from '@/lib/membership';
import AdSlotInner from './AdSlotInner';

const EEA = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE',
  'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS',
  'LI', 'NO', 'GB', 'CH'
]);

/*
 * R134 — one AdSense implementation for every slot, and the ONLY way an ad
 * unit can reach the HTML. Being a server component, the gate is enforced for
 * every render path — including pages that render <AdSlot> themselves, which is
 * exactly how a unit used to leak onto /play and /login.
 *
 * Renders nothing unless: consent allows it, the route is not ad-free, the
 * native shell is not in use, ADS_ENABLED=1, a publisher id and a numeric unit
 * id exist for this slot name.
 */
export default async function AdSlot({ slot, className = '' }: { slot: string; className?: string }) {
  const unitId = adsense.slots[slot] ?? '';
  if (!adsense.scriptEnabled || !unitId) return null;

  const requestHeaders = await headers();
  const cookieStore = await cookies();
  const country = (requestHeaders.get('x-vercel-ip-country') ?? '').toUpperCase();
  const saved = cookieStore.get('gv_consent')?.value;
  const granted = saved === 'granted' || (!EEA.has(country) && saved !== 'denied');
  const viewer = cookieStore.get(SESSION_COOKIE)?.value ? await currentUser().catch(() => null) : null;
  const adFreeMember = viewer ? await hasBenefit(viewer, 'no_ads').catch(() => false) : false;

  const gate = adGate({
    path: requestHeaders.get('x-gv-path') ?? '',
    granted,
    userAgent: requestHeaders.get('user-agent') ?? '',
    adFreeMember
  });
  if (!gate.adsense) return null;
  /* R135 — split mode: a page running a third-party partner tag never also runs AdSense. */
  if (!adsenseAllowedOn(requestHeaders.get('x-gv-path') ?? '')) return null;

  return (
    <div className={className}>
      <AdSlotInner slot={unitId} publisher={adsense.publisher} />
    </div>
  );
}
