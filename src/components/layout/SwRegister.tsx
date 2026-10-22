'use client';

import { useEffect } from 'react';

/* R118 — register the offline service worker. Production only: in dev a service
   worker would cache-bust HMR and stale-serve pages. Registration failures are
   silent — the site works exactly as before without the offline layer. */
export default function SwRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }, []);
  return null;
}
