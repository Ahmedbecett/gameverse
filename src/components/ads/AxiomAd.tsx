'use client';
import { useEffect, useState } from 'react';

/* Axiom banner zone AXM-0MZFMT5A (R124) — the owner's chosen ad network.
   The loader script is rendered next to this component in the root layout and
   gated entirely server-side (EEA consent, native shell, /play + /admin + /dev
   exclusions): when gated off, neither this box nor the script exists in HTML.
   The box stays fully collapsed until the network actually fills it, so an
   empty ad-shaped placeholder is never visible (network down = no trace). */
export default function AxiomAd() {
  const [filled, setFilled] = useState(false);

  useEffect(() => {
    let tries = 0;
    const iv = setInterval(() => {
      tries += 1;
      const zone = document.getElementById('axiom-ad-AXM-0MZFMT5A');
      if (zone && (zone.childElementCount > 0 || zone.offsetHeight >= 40)) {
        setFilled(true);
        clearInterval(iv);
      } else if (tries > 25) clearInterval(iv);
    }, 600);
    return () => clearInterval(iv);
  }, []);

  return (
    <div
      className="mx-auto my-4 flex max-w-5xl justify-center px-4"
      style={filled ? undefined : { maxHeight: 0, overflow: 'hidden', marginTop: 0, marginBottom: 0 }}
      aria-hidden={!filled}
    >
      {/* Ad Zone: AXM-0MZFMT5A */}
      <div id="axiom-ad-AXM-0MZFMT5A" data-zone="AXM-0MZFMT5A" data-size="300x50" />
    </div>
  );
}
