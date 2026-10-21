'use client';
import { useEffect } from 'react';

/* Real AdSense units only: the owner pastes unit ids via NEXT_PUBLIC_GV_AD_SLOTS
   (JSON {"home_top":"6130970010",…}). No ids → nothing renders, never placeholders. */
export default function AdSlot({ slot }: { slot: string }) {
  const raw = process.env.NEXT_PUBLIC_GV_AD_SLOTS ?? '';
  let id = '';
  try { id = (JSON.parse(raw || '{}') as Record<string, string>)[slot] ?? ''; } catch { id = ''; }
  const publisher = process.env.NEXT_PUBLIC_ADSENSE_PUBLISHER ?? '';
  if (!id || !publisher) return null;
  return (
    <div className="mx-auto my-4 max-w-5xl px-4" data-ad-slot={slot}>
      {/* adsbygoogle.js is hoisted once in the root layout when ADS_ENABLED=1 */}
      <ins
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={publisher}
        data-ad-slot={id}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
      <AdPush />
    </div>
  );
}

function AdPush() {
  useEffect(() => {
    try {
      const w = window as unknown as { adsbygoogle?: unknown[] };
      (w.adsbygoogle = w.adsbygoogle || []).push({});
    } catch { /* ad block or network — page stays fully functional */ }
  }, []);
  return null;
}
