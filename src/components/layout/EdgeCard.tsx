'use client';
import { useEffect, useState } from 'react';

/* R114 — transparent global delivery: shows which edge region answered the ping. */
export default function EdgeCard({ labels }: { labels: Record<string, string> }) {
  const [region, setRegion] = useState<string | null>(null);
  const [ms, setMs] = useState<number | null>(null);
  useEffect(() => {
    const t0 = performance.now();
    fetch('/api/edge/ping', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => { setRegion(j.region ?? 'edge'); setMs(Math.round(performance.now() - t0)); })
      .catch(() => undefined);
  }, []);
  return (
    <section className="panel p-5" data-testid="edge-card">
      <h2 className="text-lg font-bold">🌍 {labels.edge_title}</h2>
      <p className="mut tiny mt-1">{labels.edge_sub}</p>
      <p className="mt-3 text-sm font-bold">
        {labels.edge_region}: <span className="badge ok" style={{ marginLeft: 6 }}>{region ?? '…'}</span>
        {ms !== null && <span className="tiny mut" style={{ marginLeft: 10 }}>~{ms}ms</span>}
      </p>
    </section>
  );
}
