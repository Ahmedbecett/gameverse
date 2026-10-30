'use client';
/* G5/G6 — trilingual news editor: create / edit / delete, slug auto-generated when empty. */
import { useState } from 'react';

type Row = { id: number; kind: string; title_en: string; slug: string | null; created_at: string };

const empty = { kind: 'news', title_en: '', title_ar: '', title_fr: '', body_en: '', body_ar: '', body_fr: '', slug: '' };

export default function NewsAdminPanel({ news }: { news: Row[] }) {
  const [rows, setRows] = useState(news);
  const [form, setForm] = useState({ ...empty });
  const [editing, setEditing] = useState<number | null>(null);
  const [msg, setMsg] = useState('');

  async function refresh() {
    const res = await fetch('/api/admin/news');
    if (res.ok) { const j = await res.json(); setRows((j.news ?? []).map((n: any) => ({ id: n.id, kind: n.kind, title_en: n.title_en, slug: n.slug, created_at: n.created_at }))); }
  }

  async function save() {
    const res = await fetch(editing ? `/api/admin/news/${editing}` : '/api/admin/news', {
      method: editing ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, title_en: form.title_en || form.title_ar || form.title_fr, body_en: form.body_en || form.body_ar || form.body_fr })
    });
    const j = await res.json();
    setMsg(res.ok ? `saved #${j.news.id}` : (j.error ?? 'failed'));
    if (res.ok) { setForm({ ...empty }); setEditing(null); await refresh(); }
  }

  async function remove(id: number) {
    if (!window.confirm(`Delete news #${id}?`)) return;
    const res = await fetch(`/api/admin/news/${id}`, { method: 'DELETE' });
    setMsg(res.ok ? `deleted ${id}` : 'failed');
    if (res.ok) await refresh();
  }

  const field = (k: keyof typeof empty, ph: string, ta = false) => ta
    ? <textarea key={k} className="input" rows={4} placeholder={ph} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
    : <input key={k} className="input" placeholder={ph} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />;

  return (
    <div className="mt-6 flex flex-col gap-6">
      <div className="panel p-3 flex flex-col gap-2">
        <div className="flex gap-2 flex-wrap">
          <select className="input" style={{ width: 140 }} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
            <option value="news">news</option><option value="review">review</option><option value="guide">guide</option>
          </select>
          {field('slug', 'slug (optional)')}
        </div>
        {field('title_en', 'title EN')}
        {field('body_en', 'body EN', true)}
        <div className="grid gap-2 md:grid-cols-2">
          {field('title_ar', 'العنوان AR')}{field('title_fr', 'titre FR')}
        </div>
        <div className="grid gap-2 md:grid-cols-2">
          {field('body_ar', 'النص AR', true)}{field('body_fr', 'corps FR', true)}
        </div>
        <p className="flex gap-2 items-center">
          <button className="btn" data-testid="news-save" onClick={save}>{editing ? `update #${editing}` : 'publish'}</button>
          {editing ? <button className="btn ghost small" onClick={() => { setEditing(null); setForm({ ...empty }); }}>cancel</button> : null}
          {msg ? <span className="mut" role="status" data-testid="news-msg">{msg}</span> : null}
        </p>
      </div>
      <ul className="panel p-3">
        {rows.map((n) => (
          <li key={n.id} className="flex items-center justify-between gap-3 border-b py-2" style={{ borderColor: 'var(--line)' }} data-testid={`news-row-${n.id}`}>
            <span className="mut" style={{ fontSize: 13 }}>#{n.id} [{n.kind}] {n.title_en}{n.slug ? ` — /news/${n.slug}` : ''}</span>
            <span className="flex gap-2">
              <button className="btn ghost small" onClick={() => setEditing(n.id)}>edit</button>
              <button className="btn ghost small" onClick={() => remove(n.id)}>delete</button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
