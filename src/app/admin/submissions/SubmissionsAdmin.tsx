'use client';
import { useState } from 'react';
import Link from 'next/link';

/* Admin review UI for the developer portal — real actions against the live DB,
   every click produces an audited event (dev_submission_events + system_events). */

export type Row = {
  id: number; title: string; status: string; version: number; build_files: number; build_size: number;
  play_url: string; build_entry: string; ownership: string; security_report: Record<string, any>;
  review_notes: string; devices: string[]; created_at: string; updated_at: string;
  published_game_id: number | null; published_slug: string | null;
  studio_name: string; studio_email: string; website: string; category_name: string | null;
};

const BADGE: Record<string, string> = { submitted: 'ok', under_review: 'ok', approved: 'ok', published: 'ok', rejected: 'bad', suspended: 'bad', draft: '' };

export default function SubmissionsAdmin({ initial }: { initial: Row[] }) {
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  async function act(row: Row, action: string) {
    if (action === 'reject' && !(notes[row.id] ?? '').trim()) { setMsg({ kind: 'err', text: `Write rejection notes for "${row.title}" first — developers must receive feedback.` }); return; }
    if (action === 'remove' && !window.confirm(`Remove submission #${row.id} "${row.title}"? If published, the catalog game is deleted too.`)) return;
    if (action === 'publish' && !window.confirm(`Publish "${row.title}" to the public catalog? Confirm you verified the distribution rights below.`)) return;
    setBusy(`${row.id}-${action}`);
    const r = await fetch('/api/admin/submissions', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ submissionId: row.id, action, notes: notes[row.id] ?? '' })
    });
    const j = await r.json().catch(() => ({}));
    setBusy('');
    if (r.status === 200) {
      setMsg({ kind: 'ok', text: action === 'publish' ? `Published → /games/${j.slug}` : `Action "${action}" done.` });
      setTimeout(() => window.location.reload(), 600);
    } else setMsg({ kind: 'err', text: j.error ?? 'Action failed.' });
  }

  const fmt = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Developer submissions ({initial.length})</h2>
        <Link className="navlink tiny" href="/admin/partnerships">Partnership inquiries →</Link>
      </div>
      {msg ? <p className="panel mt-3 p-3 tiny" style={{ color: msg.kind === 'ok' ? 'var(--green)' : 'var(--danger)' }} data-testid="admin-sub-msg">{msg.text}</p> : null}
      {initial.length === 0 ? <p className="mut tiny mt-3">No submissions yet — the portal is live at /developers.</p> : (
        <ul className="mt-4 flex flex-col gap-4">
          {initial.map((s) => (
            <li key={s.id} className="panel p-4" data-testid={`sub-${s.id}`}>
              <div className="flex flex-wrap items-center gap-2">
                <strong>#{s.id} · {s.title}</strong>
                <span className={`badge ${BADGE[s.status] ?? ''}`}>{s.status.replace('_', ' ')}</span>
                <span className="mut tiny">v{s.version} · {s.build_files > 0 ? `${s.build_files} files (${fmt(s.build_size)})` : s.play_url ? 'external URL' : 'no build'}</span>
                <span className="mut tiny ms-auto">{new Date(s.updated_at).toISOString().slice(0, 16).replace('T', ' ')}</span>
              </div>
              <p className="mut tiny mt-2">
                Studio: <strong>{s.studio_name}</strong> · {s.studio_email}{s.website ? <> · <a className="navlink" href={s.website} rel="noopener nofollow" target="_blank">{s.website.replace(/^https?:\/\//, '')}</a></> : null}
                {s.category_name ? <> · Category: {s.category_name}</> : null} · Devices: {s.devices.join(', ')}
              </p>
              <p className="mut tiny mt-1">Rights declaration: <span data-testid={`rights-${s.id}`}>{s.ownership || '— MISSING —'}</span></p>
              {s.security_report?.verdict ? (
                <p className="tiny mt-1" data-testid={`sec-${s.id}`}>
                  Security scan: <span className={`badge ${s.security_report.verdict === 'pass' ? 'ok' : 'bad'}`}>{s.security_report.verdict}</span>
                  {s.security_report.reasons?.length ? <span style={{ color: 'var(--danger)' }}> · {s.security_report.reasons.join(' · ')}</span> : null}
                  {s.security_report.warnings?.length ? <span className="mut"> · {s.security_report.warnings.join(' · ')}</span> : null}
                </p>
              ) : null}
              {s.review_notes ? <p className="mut tiny mt-1">Last review notes: {s.review_notes}</p> : null}
              {s.published_slug ? <p className="tiny mt-1" style={{ color: 'var(--green)' }}>Live: <Link className="navlink" href={`/games/${s.published_slug}`}>/games/{s.published_slug}</Link></p> : null}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input className="input tiny" style={{ flex: '1 1 220px' }} placeholder="Review notes (required to reject)" value={notes[s.id] ?? ''} onChange={(e) => setNotes({ ...notes, [s.id]: e.target.value })} data-testid={`notes-${s.id}`} />
                {s.status === 'submitted' ? <button className="btn ghost small" disabled={busy !== ''} onClick={() => act(s, 'open')}>Open review</button> : null}
                {['submitted', 'under_review'].includes(s.status) ? <button className="btn green small" disabled={busy !== ''} onClick={() => act(s, 'approve')} data-testid={`approve-${s.id}`}>Approve</button> : null}
                {['submitted', 'under_review', 'approved'].includes(s.status) ? <button className="btn ghost small" style={{ color: 'var(--danger)' }} disabled={busy !== ''} onClick={() => act(s, 'reject')}>Reject</button> : null}
                {s.status === 'approved' ? <button className="btn small" disabled={busy !== ''} onClick={() => act(s, 'publish')} data-testid={`publish-${s.id}`}>Publish to catalog</button> : null}
                {s.status === 'published' ? <button className="btn ghost small" style={{ color: 'var(--danger)' }} disabled={busy !== ''} onClick={() => act(s, 'suspend')}>Suspend</button> : null}
                {s.status === 'suspended' ? <button className="btn green small" disabled={busy !== ''} onClick={() => act(s, 'resume')}>Resume</button> : null}
                {!['published'].includes(s.status) ? <button className="btn ghost small" style={{ color: 'var(--danger)' }} disabled={busy !== ''} onClick={() => act(s, 'remove')} data-testid={`remove-${s.id}`}>Remove</button> : null}
                {(s.build_entry || s.play_url) ? (
                  <a className="btn ghost small" target="_blank" rel="noopener noreferrer"
                    href={s.build_entry ? `/api/dev-build/${s.id}/${s.build_entry}` : s.play_url}>Preview build</a>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
