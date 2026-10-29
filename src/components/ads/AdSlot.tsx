'use client';
import { useEffect } from 'react';
import { adsense } from '@/lib/ads';

/*
 * R134 — one AdSense implementation for every slot.
 * Renders nothing at all unless ADS_ENABLED=1 AND NEXT_PUBLIC_ADSENSE_PUBLISHER
 * is set AND a numeric unit id exists for this slot name in
 * NEXT_PUBLIC_GV_AD_SLOTS (JSON, e.g. {"home_after_hero":"6130970010"}).
 */
export default function AdSlot({ slot, className = '' }: { slot: string; className?: string }) {
  const id = adsense.slots[slot] ?? '';
  const publisher = adsense.publisher;
  const enabled = adsense.scriptEnabled && Boolean(id) && Boolean(publisher);
  if (!enabled) return null;

  return (
    <div className={`mx-auto my-6 w-full max-w-5xl px-4 ${className}`} data-ad-slot={slot}>
      <div className="mb-1 text-center text-[10px] font-semibold uppercase tracking-widest opacity-50">Ad</div>
      <ins
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={publisher}
        data-ad-slot={id}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
      <AdPush slot={slot} />
    </div>
  );
}

function AdPush({ slot }: { slot: string }) {
  useEffect(() => {
    try {
      const w = window as unknown as { adsbygoogle?: unknown[] };
      (w.adsbygoogle = w.adsbygoogle || []).push({});
    } catch {
      /* ad blocker or offline — the page stays fully functional */
    }
  }, [slot]);
  return null;
}
