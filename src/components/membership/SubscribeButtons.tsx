'use client';
/* G1/P2 — subscription trigger + cancellation. Both are server-mediated:
   subscribe returns PayPal's approval URL; cancel calls PayPal then re-syncs. */
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function SubscribeButton({ planId, label, notConfigured }: { planId: number; label: string; notConfigured: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  return (
    <div className="mt-4 w-full">
      <button type="button" className="btn w-full" data-testid={`subscribe-${planId}`} disabled={busy}
        onClick={async () => {
          setBusy(true); setError('');
          try {
            const res = await fetch('/api/membership/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ planId }) });
            const j = await res.json();
            if (res.status === 503) { setError(notConfigured); return; }
            if (res.status === 401) { router.push('/login?next=/membership'); return; }
            if (!res.ok || !j.approveUrl) { setError(j?.error ?? 'subscribe-failed'); return; }
            window.location.href = j.approveUrl;
          } catch { setError('network-error'); } finally { setBusy(false); }
        }}>
        {busy ? '…' : label}
      </button>
      {error ? <p className="mut mt-1" style={{ fontSize: 12 }} role="alert">{error}</p> : null}
    </div>
  );
}

export function CancelSubscriptionButton({ label, confirm }: { label: string; confirm: string }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const router = useRouter();
  return (
    <button type="button" className="btn ghost small" data-testid="cancel-subscription" disabled={busy}
      onClick={async () => {
        if (!window.confirm(confirm)) return;
        setBusy(true);
        try {
          const res = await fetch('/api/membership/cancel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
          const j = await res.json();
          setDone(res.ok ? j.status : (j?.error ?? 'failed'));
          router.refresh();
        } finally { setBusy(false); }
      }}>
      {busy ? '…' : done ? `✓ ${done}` : label}
    </button>
  );
}
