'use client';
import { useState } from 'react';

export default function AccountDelete({ label }: { label: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      data-testid="delete-account"
      className="btn ghost small"
      style={{ color: 'var(--danger)' }}
      disabled={busy}
      onClick={async () => {
        if (!window.confirm(label + '?')) return;
        setBusy(true);
        await fetch('/api/profile', { method: 'DELETE' });
        window.location.reload();
      }}
    >
      {label}
    </button>
  );
}
