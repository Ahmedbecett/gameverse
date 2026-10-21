'use client';
import { useEffect, useState } from 'react';

type Row = { id: number; createdAt: string; device: string | null; ip: string | null; current: boolean };

/* Active login sessions manager: lists my own live sessions (device hint, approximate
   IP, age), flags the current one, and can revoke one or all others (soft revoke —
   the cookie dies on its next check). */
export default function SessionsPanel({ labels }: { labels: { title: string; current: string; revoke: string; revokeOthers: string; none: string; unknown: string } }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState(false);
  const load = async () => {
    const r = await fetch('/api/sessions');
    const j = await r.json().catch(() => ({}));
    setRows(r.status === 200 ? j.sessions : []);
  };
  useEffect(() => { load(); }, []);
  const revoke = async (id: number) => {
    setBusy(true);
    await fetch('/api/sessions/revoke', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
    await load(); setBusy(false);
  };
  const revokeOthers = async () => {
    setBusy(true);
    await fetch('/api/sessions/revoke-others', { method: 'POST' });
    await load(); setBusy(false);
  };
  return (
    <section className="panel mt-4 p-5" data-testid="sessions-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{labels.title}</h2>
        <button className="btn ghost small" type="button" disabled={busy} onClick={revokeOthers}>{labels.revokeOthers}</button>
      </div>
      {rows === null ? <p className="mut tiny mt-2">…</p> : rows.length === 0 ? <p className="mut tiny mt-2">{labels.none}</p> : (
        <table className="table mt-2"><tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td style={{ maxWidth: 320, wordBreak: 'break-word' }}>
                <strong style={{ fontSize: 12 }}>{r.device ? r.device.slice(0, 60) : labels.unknown}</strong>
                <span className="mut tiny" style={{ display: 'block' }}>{new Date(r.createdAt).toISOString().slice(0, 16).replace('T', ' ')} UTC{r.ip ? ` · ${r.ip}` : ''}</span>
              </td>
              <td>{r.current ? <span className="tiny" style={{ color: 'var(--green)' }}>{labels.current}</span> : null}</td>
              <td style={{ textAlign: 'end' }}>
                {!r.current ? <button className="btn ghost small" type="button" disabled={busy} onClick={() => revoke(r.id)}>{labels.revoke}</button> : null}
              </td>
            </tr>
          ))}
        </tbody></table>
      )}
    </section>
  );
}
