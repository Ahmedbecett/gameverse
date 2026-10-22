'use client';
import { useEffect, useState } from 'react';

type Status = { current: number; longest: number; points: number; lastClaim: string | null; canClaim: boolean; todayPoints: number };

/* R114 — daily reward + streak card on /profile. */
export default function RewardsPanel({ labels }: { labels: Record<string, string> }) {
  const [st, setSt] = useState<Status | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { fetch('/api/rewards').then((r) => (r.ok ? r.json() : null)).then((j) => j && setSt(j)).catch(() => undefined); }, []);

  const claim = async () => {
    setBusy(true);
    const r = await fetch('/api/rewards/claim', { method: 'POST' });
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      setMsg(`+${j.gained} ${labels.rw_got} 🔥 ${j.streak}`);
      const s = await fetch('/api/rewards').then((x) => x.json());
      setSt(s);
    } else if (r.status === 409) setMsg(labels.rw_claimed);
    setBusy(false);
  };

  return (
    <section className="panel p-5" data-testid="rewards-panel">
      <h2 className="text-lg font-bold">🎁 {labels.rw_title}</h2>
      <p className="mut tiny mt-1">{labels.rw_sub}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <div className="panel p-3 text-center"><b style={{ fontSize: 20 }}>🔥 {st?.current ?? 0}</b><p className="tiny mut">{labels.rw_streak}</p></div>
        <div className="panel p-3 text-center"><b style={{ fontSize: 20 }}>{st?.longest ?? 0}</b><p className="tiny mut">{labels.rw_longest}</p></div>
        <div className="panel p-3 text-center"><b style={{ fontSize: 20 }}>⭐ {st?.points ?? 0}</b><p className="tiny mut">{labels.rw_points}</p></div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button className="btn small green" disabled={!st?.canClaim || busy} onClick={claim} data-testid="claim-btn">
          {st?.canClaim ? `${labels.rw_claim} (+${st.todayPoints})` : labels.rw_claimed}
        </button>
        {msg && <span className="tiny" style={{ color: '#22c55e', fontWeight: 700 }}>{msg}</span>}
        {!st?.canClaim && st && <span className="tiny mut">{labels.rw_next}: {st.todayPoints} ⭐</span>}
      </div>
    </section>
  );
}
