'use client';
import { useState } from 'react';

/* Owner control for the opt-in weekly digest: shows how many users opted in and
   triggers the run; the API only mails opted-in users not sent in the last 6 days
   and reports accepted/failed counts honestly. */
export default function DigestPanel({ optedIn }: { optedIn: number }) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true); setMsg('');
    const r = await fetch('/api/admin/digest', { method: 'POST' });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.status === 200) setMsg(`Due ${j.due} · accepted ${j.sent} · failed ${j.failed} · opted-in ${j.optedIn}`);
    else setMsg(j.error || `HTTP ${r.status}`);
  };
  return (
    <div className="panel mt-4 flex flex-wrap items-center gap-3 p-4" data-testid="admin-digest-panel">
      <p className="tiny mut" style={{ flex: 1 }}>Weekly email digest (Brevo, opt-in only) — currently <strong style={{ color: 'var(--electric)' }}>{optedIn}</strong> user(s) opted in.</p>
      <button className="btn ghost small" type="button" disabled={busy} onClick={run}>Run weekly digest now</button>
      {msg && <p className="tiny" style={{ width: '100%' }}>{msg}</p>}
    </div>
  );
}
