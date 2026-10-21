'use client';
import { useState } from 'react';

type Initial = Record<string, any> | null;

export default function GameForm({ initial, categories, mode }: { initial: Initial; categories: { name: string; slug: string }[]; mode: 'new' | 'edit' }) {
  const [f, setF] = useState<Record<string, any>>(initial ?? {
    title: '', slug: '', description: '', longDescription: '', categorySlug: categories[0]?.slug ?? '',
    platforms: 'Web', gameType: 'play', playKind: 'original', engine: '', playUrl: '', downloadUrl: '',
    coverImage: '/covers/generic.svg', developer: '', licenseType: '', sourceNote: '', version: '',
    requirements: '', instructions: '', status: 'draft'
  });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: unknown) => setF((s) => ({ ...s, [k]: v }));

  const payload = () => ({
    title: f.title, slug: f.slug, description: f.description, longDescription: f.longDescription || undefined,
    categorySlug: f.categorySlug, platforms: String(f.platforms).split(',').map((s: string) => s.trim()).filter(Boolean),
    gameType: f.gameType, playKind: f.playKind || null, engine: f.engine || null, playUrl: f.playUrl || null,
    downloadUrl: f.downloadUrl || null,
    downloadAssets: f.downloadAssetsText ? String(f.downloadAssetsText).split('\n').filter(Boolean).map((line: string) => {
      const [label, url, size] = line.split('|');
      return { label: label?.trim() ?? '', url: url?.trim() ?? '', sizeBytes: Number(size) || undefined };
    }) : undefined,
    coverImage: f.coverImage, developer: f.developer, publisher: f.publisher, permissionProof: f.permissionProof, licenseType: f.licenseType, sourceNote: f.sourceNote,
    version: f.version, requirements: f.requirements, instructions: f.instructions, status: f.status
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(null);
    const url = mode === 'new' ? '/api/admin/games' : `/api/admin/games/${initial?.id}`;
    const r = await fetch(url, { method: mode === 'new' ? 'POST' : 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload()) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) { setMsg({ ok: true, text: 'Saved.' }); window.setTimeout(() => { window.location.href = '/admin/games'; }, 700); }
    else setMsg({ ok: false, text: j.error ?? 'Error' });
  };

  const del = async () => {
    if (!window.confirm('Delete this game and its related rows?')) return;
    await fetch(`/api/admin/games/${initial?.id}`, { method: 'DELETE' });
    window.location.href = '/admin/games';
  };

  const field = (key: string, label: string, type: 'text' | 'textarea' | 'select' = 'text', opts?: string[]) => (
    <div className="flex-1" style={{ minWidth: 220 }}>
      <label className="tiny mut" htmlFor={`f-${key}`}>{label}</label>
      {type === 'textarea' ? (
        <textarea id={`f-${key}`} className="input mt-1" rows={3} value={f[key] ?? ''} onChange={(e) => set(key, e.target.value)} />
      ) : type === 'select' ? (
        <select id={`f-${key}`} className="input mt-1" value={f[key] ?? ''} onChange={(e) => set(key, e.target.value)}>
          {opts?.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      ) : (
        <input id={`f-${key}`} className="input mt-1" value={f[key] ?? ''} onChange={(e) => set(key, e.target.value)} />
      )}
    </div>
  );

  return (
    <form className="panel flex flex-col gap-3 p-5" onSubmit={submit}>
      <div className="flex flex-wrap gap-3">
        {field('title', 'Title')}{field('slug', 'Slug (a-z0-9-)')}
      </div>
      <div className="flex flex-wrap gap-3">
        {field('description', 'Short description', 'textarea')}
      </div>
      {field('longDescription', 'Full description', 'textarea')}
      <div className="flex flex-wrap gap-3">
        <div className="flex-1" style={{ minWidth: 180 }}>
          <label className="tiny mut" htmlFor="f-cat">Category</label>
          <select id="f-cat" className="input mt-1" value={f.categorySlug} onChange={(e) => set('categorySlug', e.target.value)}>
            {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
        </div>
        {field('platforms', 'Platforms (comma separated)')}
        <div className="flex-1" style={{ minWidth: 140 }}>
          <label className="tiny mut" htmlFor="f-type">Type</label>
          <select id="f-type" className="input mt-1" value={f.gameType} onChange={(e) => set('gameType', e.target.value)}>
            <option value="play">play</option><option value="download">download</option><option value="both">both</option>
          </select>
        </div>
        <div className="flex-1" style={{ minWidth: 140 }}>
          <label className="tiny mut" htmlFor="f-kind">Play kind</label>
          <select id="f-kind" className="input mt-1" value={f.playKind ?? ''} onChange={(e) => set('playKind', e.target.value || null)}>
            <option value="">—</option><option value="original">original</option><option value="external">external</option>
          </select>
        </div>
        <div className="flex-1" style={{ minWidth: 140 }}>
          <label className="tiny mut" htmlFor="f-status">Status</label>
          <select id="f-status" className="input mt-1" value={f.status} onChange={(e) => set('status', e.target.value)}>
            <option value="draft">draft</option><option value="review">review</option><option value="published">published</option><option value="disabled">disabled</option>
          </select>
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        {field('engine', 'Engine key (originals)')}{field('playUrl', 'External play URL (sandboxed)')}
      </div>
      <div className="flex flex-wrap gap-3">
        {field('downloadUrl', 'Official download page')}{field('coverImage', 'Cover image path/URL')}
      </div>
      {field('downloadAssetsText', 'Download assets (one per line: label|url|bytes)', 'textarea')}
      <div className="flex flex-wrap gap-3">
        {field('developer', 'Developer')}{field('publisher', 'Publisher')}{field('version', 'Version')}
      </div>
      {field('permissionProof', 'Permission proof / licence evidence (URL or reference)')}
      {field('sourceNote', 'Source / licensing note')}
      <div className="flex flex-wrap gap-3">
        {field('requirements', 'Requirements')}{field('instructions', 'Controls / instructions')}
      </div>
      <div className="flex gap-2">
        <button className="btn" disabled={busy} type="submit">{busy ? 'Saving…' : mode === 'new' ? 'Create game' : 'Save changes'}</button>
        {mode === 'edit' ? <button className="btn ghost" type="button" onClick={del} style={{ color: 'var(--danger)' }}>Delete</button> : null}
      </div>
      {msg ? <p className={msg.ok ? 'ok-msg' : 'err'} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p> : null}
    </form>
  );
}
