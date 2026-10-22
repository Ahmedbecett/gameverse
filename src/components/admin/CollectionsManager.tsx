'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export type CollRow = { id: number; slug: string; title: string; active: boolean; position: number | null; note: string | null; game_slug: string | null; game_title: string | null };

/* Owner curation console (R116): add a published game to a collection with a curator
   note, remove an item, or hide/show a whole collection. Writes go through the
   admin-only API; the server re-checks the role on every request. */
export default function CollectionsManager({ rows, available, labels }: {
  rows: CollRow[];
  available: { slug: string; title: string }[];
  labels: { manage: string; add: string; remove: string; hidden: string; note: string; busy: string };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const collections = rows.reduce<Record<string, { slug: string; title: string; active: boolean; items: CollRow[] }>>((acc, r) => {
    acc[r.slug] ||= { slug: r.slug, title: r.title, active: r.active, items: [] };
    if (r.game_slug) acc[r.slug].items.push(r);
    return acc;
  }, {});

  const act = async (body: Record<string, unknown>) => {
    setBusy(true); setMsg('');
    try {
      const r = await fetch('/api/admin/collections', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => null);
      if (!r.ok) setMsg(j?.error ?? `HTTP ${r.status}`);
      else router.refresh();
    } catch { setMsg('network error'); }
    setBusy(false);
  };

  return (
    <div className="mt-6 flex flex-col gap-5">
      <h2 className="text-lg font-bold">{labels.manage}</h2>
      {Object.values(collections).map((c) => (
        <section key={c.slug} className="panel p-4" data-testid={`admin-coll-${c.slug}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-extrabold">🏅 {c.title} <span className="badge">{c.slug}</span></h3>
            <div className="flex items-center gap-2">
              {!c.active ? <span className="badge bad">{labels.hidden}</span> : null}
              <button className="btn ghost small" disabled={busy} onClick={() => act({ action: 'toggle', collectionSlug: c.slug })}>
                {c.active ? '' : ''} toggle
              </button>
            </div>
          </div>
          <table className="table mt-3"><tbody>
            {c.items.map((it) => (
              <tr key={`${it.game_slug}`}>
                <td style={{ width: 30 }} className="mut tiny">#{it.position}</td>
                <td><strong>{it.game_title}</strong> <span className="mut tiny">({it.game_slug})</span></td>
                <td className="mut tiny">{it.note}</td>
                <td style={{ textAlign: 'end' }}>
                  <button className="btn ghost small" disabled={busy} onClick={() => act({ action: 'remove', collectionSlug: c.slug, gameSlug: it.game_slug })}>{labels.remove}</button>
                </td>
              </tr>
            ))}
            {c.items.length === 0 ? <tr><td className="mut tiny" colSpan={4}>—</td></tr> : null}
          </tbody></table>
          <AddRow collectionSlug={c.slug} available={available} labels={labels} busy={busy} act={act} />
        </section>
      ))}
      {msg ? <p className="err tiny" role="alert">{msg}</p> : null}
      {busy ? <p className="mut tiny">{labels.busy}</p> : null}
    </div>
  );
}

function AddRow({ collectionSlug, available, labels, busy, act }: {
  collectionSlug: string;
  available: { slug: string; title: string }[];
  labels: { add: string; note: string };
  busy: boolean;
  act: (b: Record<string, unknown>) => Promise<void>;
}) {
  const [slug, setSlug] = useState('');
  const [note, setNote] = useState('');
  return (
    <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (slug) void act({ action: 'add', collectionSlug, gameSlug: slug, note }); }}>
      <select className="input" value={slug} onChange={(e) => setSlug(e.target.value)} aria-label={labels.add} style={{ maxWidth: 240 }}>
        <option value="">+ {labels.add}…</option>
        {available.map((g) => <option key={g.slug} value={g.slug}>{g.title}</option>)}
      </select>
      <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={labels.note} maxLength={240} style={{ flex: 1, minWidth: 180 }} />
      <button className="btn small green" disabled={busy || !slug} type="submit">{labels.add}</button>
    </form>
  );
}
