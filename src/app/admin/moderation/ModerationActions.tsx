'use client';
import { useState } from 'react';

export default function ModerationActions({ kind, id, status }: { kind: 'report' | 'review'; id: number; status?: string }) {
  const [busy, setBusy] = useState(false);
  const act = async (action: 'reviewed' | 'dismissed' | 'delete') => {
    setBusy(true);
    if (kind === 'report' && action !== 'delete') {
      await fetch('/api/admin/moderation', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reportId: id, status: action }) });
    } else {
      await fetch('/api/admin/moderation', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reviewId: id }) });
    }
    setBusy(false);
    window.location.reload();
  };
  if (kind === 'report') {
    return (
      <span className="flex gap-1">
        {status !== 'reviewed' ? <button className="btn ghost small" disabled={busy} onClick={() => act('reviewed')}>Mark reviewed</button> : null}
        {status !== 'dismissed' ? <button className="btn ghost small" disabled={busy} onClick={() => act('dismissed')}>Dismiss</button> : null}
      </span>
    );
  }
  return <button className="btn ghost small" style={{ color: 'var(--danger)' }} disabled={busy} onClick={() => act('delete')}>Remove</button>;
}
