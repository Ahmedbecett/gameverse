'use client';

import { useEffect } from 'react';

/* Register the offline service worker (production only — in dev a service
   worker would cache-bust HMR) and surface update events to PwaInstall:
   when a new worker finishes installing while an old one controls the page,
   dispatch `gv-sw-update` so the user can apply it with one tap. */
export default function SwRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

    let reg: ServiceWorkerRegistration | undefined;

    const watch = (registration: ServiceWorkerRegistration) => {
      reg = registration;
      const announce = (worker: ServiceWorker) => {
        // only prompt when an older worker is actually controlling clients
        if (navigator.serviceWorker.controller) {
          window.dispatchEvent(new CustomEvent('gv-sw-update', { detail: worker }));
        }
      };
      if (registration.waiting) announce(registration.waiting);
      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed') announce(installing);
        });
      });
      // check for a new deploy when the tab regains focus
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registration.update().catch(() => {});
      });
    };

    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').then(watch).catch(() => {});
    });

    return () => { reg?.update?.().catch(() => {}); };
  }, []);
  return null;
}
