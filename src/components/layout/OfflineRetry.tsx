'use client';

/* R118 — retry affordance on the offline fallback page. A real reload re-issues
   the navigation through the service worker: if connectivity returned, the
   network-first strategy serves fresh HTML; if not, the cached page or this
   offline screen comes back. */
export default function OfflineRetry({ label }: { label: string }) {
  return (
    <button type="button" className="btn mt-4" onClick={() => window.location.reload()}>
      {label}
    </button>
  );
}
