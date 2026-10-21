'use client';
import { useEffect } from 'react';

/* Fires one beacon per client-side page mount so the owner sees real traffic
   (path + country) in the admin dashboard. Skips admin/api surfaces. */
export default function PageBeacon() {
  useEffect(() => {
    const path = window.location.pathname;
    if (path.startsWith('/admin') || path.startsWith('/api')) return;
    fetch('/api/pageview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path })
    }).catch(() => undefined);
  }, []);
  return null;
}
