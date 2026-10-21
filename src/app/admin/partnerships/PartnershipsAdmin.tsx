'use client';
import { useState } from 'react';
import Link from 'next/link';

type Row = { id: number; company: string; email: string; website: string; kind: string; message: string; status: string; created_at: string };

const STATUSES = ['new', 'contacted', 'negotiating', 'signed', 'declined'] as const;

export default function PartnershipsAdmin({ initial }: { initial: Row[] }) {
  const [rows, setRows] = useState(initial);
  const [busy, setBusy] = useState(0);

  async function setStatus(row: Row, status: string) {
    setBusy(row.id);
    const r = await fetch('/api/admin/partnerships', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: row.id, status }) });
    setBusy(0);
    if (r.status === 200) setRows((rs) => rs.map((x) => (x.id === row.id ? { ...x, status } : x)));
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Partnership & licensing inquiries ({rows.length})</h2>
        <Link className="navlink tiny" href="/admin/submissions">Developer submissions →</Link>
      </div>
      {rows.length === 0 ? <p className="mut tiny mt-3">No inquiries yet — the public form is live on /partners.</p> : (
        <ul className="mt-4 flex flex-col gap-3">
          {rows.map((r) => (
            <li key={r.id} className="panel p-4" data-testid={`inq-${r.id}`}>
              <div className="flex flex-wrap items-center gap-2">
                <strong>{r.company}</strong>
                <span className="badge">{r.kind}</span>
                <span className={`badge ${r.status === 'signed' ? 'ok' : r.status === 'declined' ? 'bad' : ''}`}>{r.status}</span>
                <span className="mut tiny ms-auto">{new Date(r.created_at).toISOString().slice(0, 16).replace('T', ' ')}</span>
              </div>
              <p className="mut tiny mt-1">
                <a className="navlink" href={`mailto:${r.email}`}>{r.email}</a>
                {r.website ? <> · <a className="navlink" href={r.website} rel="noopener nofollow" target="_blank">{r.website.replace(/^https?:\/\//, '')}</a></> : null}
              </p>
              <p className="tiny mt-2" style={{ whiteSpace: 'pre-wrap' }}>{r.message}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {STATUSES.filter((s) => s !== r.status).map((s) => (
                  <button key={s} className="btn ghost small" disabled={busy === r.id} onClick={() => setStatus(r, s)}>→ {s}</button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
