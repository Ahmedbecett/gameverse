'use client';
import { useEffect } from 'react';

/*
 * R137 — page-level partner tag injection.
 *
 * Networks like Monetag serve formats that live in the PAGE itself (in-page
 * push, vignette, popunder). They cannot run inside the sandboxed partner
 * frame: an opaque-origin iframe denies IndexedDB/localStorage and screen
 * metrics, which those formats need (the tag dies with
 * "access to the Indexed Database API is denied in this context").
 *
 * So this component injects the network's script into the real document:
 *  - client-side only (renders nothing into the SSR HTML),
 *  - after hydration, exactly once per page load (guarded by element id),
 *  - with the network's own attributes (e.g. data-zone) from GV_AD_PARTNERS,
 *  - and only when <PartnerSlot /> decided server-side that this path, mode,
 *    consent state and user agent allow it. The CSP relaxes to `script-src
 *    https:` ONLY on the declared partner routes (see middleware.ts) because
 *    these networks rotate domains (quge5 → auqot → b3mny → ekhay → …).
 */
export default function PagePartnerTag({
  src,
  attrs,
  tagId
}: {
  src: string;
  attrs?: Record<string, string>;
  tagId: string;
}) {
  useEffect(() => {
    const id = `gv-partner-${tagId.replace(/[^A-Za-z0-9_-]/g, '')}`;
    /* Inject once — never twice on the same page load. */
    if (document.getElementById(id)) return;
    const script = document.createElement('script');
    script.id = id;
    script.src = src;
    script.async = true;
    script.setAttribute('data-cfasync', 'false');
    Object.entries(attrs ?? {}).forEach(([key, value]) => script.setAttribute(key, value));
    (document.body ?? document.head).appendChild(script);
  }, [src, tagId, attrs]);

  return null;
}
