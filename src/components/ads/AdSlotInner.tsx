'use client';
import { useEffect } from 'react';

/*
 * Client half of the AdSense unit. Rendered only by the server-side <AdSlot />
 * wrapper, which is the component that enforces the advertising gate.
 */
export default function AdSlotInner({ slot, publisher }: { slot: string; publisher: string }) {
  useEffect(() => {
    try {
      const w = window as unknown as { adsbygoogle?: unknown[] };
      (w.adsbygoogle = w.adsbygoogle || []).push({});
    } catch {
      /* ad blocker or offline — the page stays fully functional */
    }
  }, [slot]);

  return (
    <div className="mx-auto my-6 w-full max-w-5xl px-4" data-ad-slot={slot}>
      <div className="mb-1 text-center text-[10px] font-semibold uppercase tracking-widest opacity-50">Ad</div>
      <ins
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={publisher}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
