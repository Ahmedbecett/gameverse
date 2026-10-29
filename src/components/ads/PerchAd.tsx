'use client';
import { useEffect, useRef } from 'react';

/* Perch direct ad space dg9w5vekfb (R127) — a direct-sales marketplace, not a
   programmatic network: advertisers book this slot from the page itself, the
   owner sees each ad and its exact payout and approves it BEFORE it can run,
   and Perch sets no cookies (their published policy). The embed renders at
   its own script tag's position (document.currentScript), so the tag is
   created imperatively inside this wrapper — exactly the createElement
   injection Perch documents for dynamic pages. Server-side gating lives in
   the root layout (EEA consent, native shell, /play + /admin + /dev
   exclusions): gated off means this component never mounts. Until the
   space is sold, Perch shows its "advertise here" invitation card. */
const SPACE = (process.env.NEXT_PUBLIC_PERCH_SPACE ?? '').trim();

/* R134 — the space id is configuration, not code: unset ⇒ renders nothing. */
export default function PerchAd() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = ref.current;
    if (!host || !SPACE || host.dataset.loaded === '1') return;
    host.dataset.loaded = '1';
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.perchads.com/embed.js';
    s.setAttribute('data-space', SPACE);
    host.appendChild(s);
  }, []);

  if (!SPACE) return null;
  return (
    <div
      className="mx-auto my-4 flex max-w-5xl justify-center px-4"
      data-perch-space={SPACE}
      ref={ref}
    />
  );
}
