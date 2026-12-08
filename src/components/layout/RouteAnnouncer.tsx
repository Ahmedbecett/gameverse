'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

/* Screen-reader announcement for client-side navigations.
   The app router swaps content without a page load, so assistive tech would
   otherwise stay silent. We mirror <title> into a polite live region after
   each route change (skipping the initial mount). */
export default function RouteAnnouncer() {
  const pathname = usePathname();
  const [message, setMessage] = useState('');
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    // let Next update document.title before we read it
    const id = window.setTimeout(() => setMessage(document.title || 'GameVerse'), 120);
    return () => window.clearTimeout(id);
  }, [pathname]);

  return (
    <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
      {message}
    </div>
  );
}
