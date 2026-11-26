'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/* Fires one beacon per client-side page mount so the owner sees real traffic
   (path + country) in the admin dashboard. Skips admin/api surfaces. */
export default function PageBeacon() {
  const path = usePathname();
  useEffect(() => {
    if (!path) return;
    if (path.startsWith('/admin') || path.startsWith('/api')) return;
    fetch('/api/pageview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path })
    }).catch(() => undefined);
  }, [path]);
  return null;
}
