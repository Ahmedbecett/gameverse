'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function MarkReadButton({ label }: { label: string }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <button
      type="button"
      className="btn ghost small"
      data-testid="mark-notifications-read"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await fetch('/api/community/notifications', { method: 'POST' });
          router.refresh();
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? '…' : label}
    </button>
  );
}
