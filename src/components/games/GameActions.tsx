'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Lang } from '@/lib/i18n';

type Labels = Record<string, string>;

/* Favorites / report / download logging / review form — all backed by real API writes. */
export default function GameActions(props: {
  gameId: number; slug: string; gameType: string;
  assets: { label: string; url: string; size_bytes?: number }[];
  lang: Lang; labels: Labels; reviewOnly?: boolean; hasSource?: boolean;
}) {
  const { gameId, slug, gameType, assets, labels, reviewOnly, hasSource } = props;
  const [me, setMe] = useState<{ id: string; role: string } | null>(null);
  const [favId, setFavId] = useState<number | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [reason, setReason] = useState('');
  const [showReport, setShowReport] = useState(false);

  useEffect(() => {
    fetch('/api/profile').then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (j?.user) {
        setMe({ id: j.user.id, role: j.user.role });
        setFavId(j.favorites?.find((f: { game_id: number }) => f.game_id === gameId)?.id ?? null);
      }
    }).catch(() => undefined);
  }, [gameId]);

  const toggleFav = async () => {
    if (!me) { window.location.href = '/login'; return; }
    if (favId) {
      await fetch(`/api/favorites/${favId}`, { method: 'DELETE' });
      setFavId(null);
    } else {
      const r = await fetch('/api/favorites', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ gameId }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) setFavId(j.id);
    }
  };

  const logDownload = async (index: number) => {
    if (!me) { window.location.href = `/login?next=${encodeURIComponent(`/games/${slug}`)}`; return; }
    try {
      const r = await fetch('/api/downloads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug, assetIndex: index }) });
      const data = await r.json();
      if (!r.ok || !data.url) throw new Error(data.error || 'Download unavailable.');
      // Same-tab navigation avoids pop-up blockers after the asynchronous request.
      window.location.assign(data.url);
    } catch (error) { setMsg({ ok: false, text: error instanceof Error ? error.message : 'Download unavailable.' }); }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch('/api/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ gameId, rating, comment: comment || undefined }) });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? { ok: true, text: '✓' } : { ok: false, text: j.error ?? 'Error' });
    if (r.ok) window.setTimeout(() => window.location.reload(), 600);
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch('/api/reports', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ gameId, reason }) });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? { ok: true, text: '✓' } : { ok: false, text: j.error ?? 'Error' });
    if (r.ok) { setShowReport(false); setReason(''); }
  };

  if (reviewOnly) {
    return (
      <form className="panel p-4" onSubmit={submitReview}>
        <p className="font-bold" style={{ fontSize: 14 }}>{labels.write}</p>
        {!me ? <p className="mut tiny mt-2">{labels.signIn}</p> : (
          <>
            <label className="tiny mut" htmlFor={`r-${gameId}`}>{labels.rating}</label>
            <select id={`r-${gameId}`} className="input mt-1" style={{ maxWidth: 90 }} value={rating} onChange={(e) => setRating(Number(e.target.value))}>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} ★</option>)}
            </select>
            <label className="tiny mut mt-2 block" htmlFor={`c-${gameId}`}>{labels.comment}</label>
            <textarea id={`c-${gameId}`} className="input mt-1" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000} />
            <button className="btn small mt-2" type="submit">{labels.submit}</button>
          </>
        )}
        {msg ? <p className={msg.ok ? 'ok-msg' : 'err'} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p> : null}
      </form>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {gameType !== 'download' ? <Link className="btn" href={`/play/${slug}`}>{labels.play}</Link> : null}
      {assets.map((a, i) => (
        <button key={a.url} className="btn green" onClick={() => logDownload(i)}>
          {labels.download}: {a.label}{a.size_bytes ? ` (${(a.size_bytes / 1048576).toFixed(0)} MB)` : ''}
        </button>
      ))}
      {assets.length === 0 && hasSource && gameType !== 'play' ? <button className="btn green" onClick={() => logDownload(0)}>{labels.download}</button> : null}
      <button className="btn ghost" onClick={toggleFav}>{favId ? labels.unfav : labels.fav}</button>
      <button className="btn ghost" onClick={() => setShowReport(!showReport)}>{labels.report}</button>
      {msg ? <span className={msg.ok ? 'ok-msg' : 'err'} role={msg.ok ? 'status' : 'alert'}>{msg.text}</span> : null}
      {showReport ? (
        <form className="flex w-full flex-wrap gap-2" onSubmit={submitReport}>
          <input className="input" style={{ flex: 1, minWidth: 220 }} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={labels.reason} minLength={5} maxLength={1000} required />
          <button className="btn small" type="submit">{labels.submit}</button>
        </form>
      ) : null}
    </div>
  );
}
