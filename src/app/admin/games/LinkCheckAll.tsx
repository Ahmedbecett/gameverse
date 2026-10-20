'use client';
import { useState } from 'react';

export default function LinkCheckAll() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  return (
    <>
      <button className="btn ghost small" disabled={busy} onClick={async () => {
        setBusy(true); setMsg('');
        const r = await fetch('/api/admin/link-check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
        const j = await r.json().catch(() => ({}));
        setBusy(false);
        setMsg(r.ok ? `Checked ${j.results?.length ?? 0} links` : j.error ?? 'Error');
        if (r.ok) window.setTimeout(() => window.location.reload(), 500);
      }}>{busy ? 'Checking…' : 'Verify all links'}</button>
      {msg ? <span className="tiny mut">{msg}</span> : null}
    </>
  );
}
