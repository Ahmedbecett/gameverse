'use client';
import { useEffect, useState } from 'react';

/* Axiom banner zone from NEXT_PUBLIC_AXIOM_ZONE (R124/R134) — the owner's chosen ad network.
   The loader script is rendered next to this component in the root layout and
   gated entirely server-side (EEA consent, native shell, /play + /admin + /dev
   exclusions): when gated off, neither this box nor the script exists in HTML.
   The box stays fully collapsed until the network actually fills it, so an
   empty ad-shaped placeholder is never visible (network down = no trace). */
const ZONE = (process.env.NEXT_PUBLIC_AXIOM_ZONE ?? '').trim();

/* R134 — the zone id is configuration, not code: unset ⇒ renders nothing. */
export default function AxiomAd() {
  const [filled, setFilled] = useState(false);

  useEffect(() => {
    if (!ZONE) return;
    let tries = 0;
    const iv = setInterval(() => {
      tries += 1;
      const zone = document.getElementById(`axiom-ad-${ZONE}`);
      if (zone && (zone.childElementCount > 0 || zone.offsetHeight >= 40)) {
        setFilled(true);
        clearInterval(iv);
      } else if (tries > 25) clearInterval(iv);
    }, 600);
    return () => clearInterval(iv);
  }, []);

  if (!ZONE) return null;
  return (
    <div
      className="mx-auto my-4 flex max-w-5xl justify-center px-4"
      style={filled ? undefined : { maxHeight: 0, overflow: 'hidden', marginTop: 0, marginBottom: 0 }}
      aria-hidden={!filled}
    >
      <div id={`axiom-ad-${ZONE}`} data-zone={ZONE} data-size="300x50" />
    </div>
  );
}
