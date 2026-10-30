'use client';
/* G1 — PayPal return handler: asks the SERVER to verify+capture. Never trusts the redirect. */
import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function SettleClient({ orderId, labels }: {
  orderId: string;
  labels: { processing: string; ok: string; fail: string; library: string; home: string };
}) {
  const [state, setState] = useState<'working' | 'ok' | 'fail'>('working');
  const [detail, setDetail] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch('/api/store/settle', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId }) });
        const j = await res.json();
        if (!alive) return;
        if (res.ok && j.status === 'fulfilled') setState('ok');
        else { setState('fail'); setDetail(j?.error ?? res.status); }
      } catch { if (alive) { setState('fail'); setDetail('network'); } }
    })();
    return () => { alive = false; };
  }, [orderId]);

  return (
    <div className="panel mt-6 p-6 text-center" data-testid={`settle-${state}`}>
      {state === 'working' ? <p className="mut">{labels.processing}</p> : null}
      {state === 'ok' ? (
        <>
          <p className="font-bold" style={{ color: 'var(--green)' }}>✓ {labels.ok}</p>
          <Link className="btn green mt-4" href="/library">{labels.library}</Link>{' '}
          <Link className="btn ghost mt-4" href="/">{labels.home}</Link>
        </>
      ) : null}
      {state === 'fail' ? (
        <>
          <p className="font-bold" style={{ color: 'var(--red, #ef4444)' }}>✕ {labels.fail}</p>
          {detail ? <p className="mut" style={{ fontSize: 12 }}>{detail}</p> : null}
          <Link className="btn ghost mt-4" href="/store">{labels.home}</Link>
        </>
      ) : null}
    </div>
  );
}
