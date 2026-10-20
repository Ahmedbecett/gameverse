'use client';
/* Ad units render ONLY after Google approval AND once the owner pastes real unit ids
   into GV_AD_SLOTS (JSON: {"footer":"ca-pub-…,…"}). Before that this renders nothing —
   no placeholders, no fake units, ever. */
export default function AdSlot({ slot }: { slot: string }) {
  if (typeof window === 'undefined') return null;
  return <AdSlotInner slot={slot} />;
}

function AdSlotInner({ slot }: { slot: string }) {
  const raw = process.env.NEXT_PUBLIC_GV_AD_SLOTS ?? '';
  let id = '';
  try { id = (JSON.parse(raw || '{}') as Record<string, string>)[slot] ?? ''; } catch { id = ''; }
  const publisher = process.env.NEXT_PUBLIC_ADSENSE_PUBLISHER ?? '';
  if (!id || !publisher) return null;
  return (
    <div className="mx-auto my-4 max-w-5xl px-4" data-ad-slot={slot}>
      <ins
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={publisher}
        data-ad-slot={id}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
