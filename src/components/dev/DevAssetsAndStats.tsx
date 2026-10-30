'use client';
/* G4 — studio stats strip + per-submission asset manager (screenshots/covers).
   Uploads are validated server-side (mime whitelist, magic bytes, 2 MB cap). */
import { useEffect, useState } from 'react';

type Sub = { id: number; title: string; status: string; version: string; published_slug: string | null };
type Stats = { submissionsTotal: number; byStatus: Record<string, number>; totalBuilds: number; publishedGames: number; plays: number; events: number };
type Asset = { id: number; kind: string; mime: string; size: number; created_at: string };

const KINDS = ['screenshot', 'cover', 'banner', 'logo', 'other'];

export default function DevAssetsAndStats() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [subs, setSubs] = useState<Sub[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const [assets, setAssets] = useState<Asset[] | null>(null);
  const [kind, setKind] = useState('screenshot');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetch('/api/dev/stats').then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (j) { setStats(j.stats); setSubs(j.submissions ?? []); }
    }).catch(() => undefined);
  }, []);

  async function loadAssets(id: number) {
    setOpen(id); setAssets(null); setMsg('');
    const r = await fetch(`/api/dev/submissions/${id}/assets`);
    if (r.ok) setAssets((await r.json()).assets);
    else setAssets([]);
  }

  async function upload(id: number, file: File) {
    setMsg('uploading…');
    const base64 = await new Promise<string>((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(String(fr.result).split(',')[1] ?? '');
      fr.onerror = rej;
      fr.readAsDataURL(file);
    }).catch(() => null);
    if (!base64) { setMsg('read failed'); return; }
    const r = await fetch(`/api/dev/submissions/${id}/assets`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, mime: file.type, base64 })
    });
    const j = await r.json();
    if (r.ok) { setMsg(`uploaded #${j.asset.id}`); await loadAssets(id); }
    else setMsg(j.error ?? 'failed');
  }

  if (!stats) return null;
  return (
    <section className="panel mt-4 p-4" data-testid="dev-stats-panel">
      <h2 className="font-bold">Studio overview</h2>
      <div className="mt-2 flex flex-wrap gap-2 mut" style={{ fontSize: 13 }}>
        <span className="badge">{stats.submissionsTotal} submissions</span>
        <span className="badge">{stats.publishedGames} published</span>
        <span className="badge">{stats.totalBuilds} builds · {stats.plays} plays</span>
        {Object.entries(stats.byStatus ?? {}).map(([k, v]) => <span key={k} className="badge">{k}: {v}</span>)}
      </div>
      {subs.map((s) => (
        <div key={s.id} className="mt-3 border-t pt-2" style={{ borderColor: 'var(--line)' }}>
          <button className="btn ghost small" data-testid={`assets-toggle-${s.id}`} onClick={() => (open === s.id ? setOpen(null) : loadAssets(s.id))}>
            {open === s.id ? 'hide assets' : 'assets'} — #{s.id} {s.title} ({s.status})
          </button>
          {open === s.id ? (
            <div className="mt-2 flex flex-col gap-2">
              <p className="flex gap-2 items-center flex-wrap">
                <select className="input" style={{ width: 140 }} value={kind} onChange={(e) => setKind(e.target.value)}>
                  {KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
                </select>
                <label className="btn ghost small cursor-pointer">
                  upload {kind}
                  <input type="file" accept="image/png,image/jpeg,image/webp" hidden data-testid={`asset-file-${s.id}`}
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(s.id, f); e.target.value = ''; }} />
                </label>
                {msg ? <span className="mut" role="status" data-testid="asset-msg">{msg}</span> : null}
              </p>
              {assets === null ? <p className="mut">loading…</p> : assets.length === 0 ? <p className="mut">no assets yet</p> : (
                <ul className="flex flex-wrap gap-2">
                  {assets.map((a) => (
                    <li key={a.id} className="badge flex items-center gap-2">
                      <img src={`/api/dev/assets/${a.id}`} alt={a.kind} width={48} height={32} style={{ objectFit: 'cover', borderRadius: 4 }} />
                      {a.kind} · {(a.size / 1024).toFixed(0)} KB
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </div>
      ))}
    </section>
  );
}
