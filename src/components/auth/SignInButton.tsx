'use client';
import { useState } from 'react';
import { googleIdToken } from '@/lib/firebase-client';

export default function SignInButton({ label }: { label: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  return (
    <>
      <button
        className="btn"
        disabled={busy}
        onClick={async () => {
          setBusy(true); setErr('');
          try {
            const { token, name, photo } = await googleIdToken();
            const r = await fetch('/api/auth/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: token, name, photo }) });
            if (r.ok) window.location.reload();
            else setErr((await r.json().catch(() => ({})))?.error ?? 'Sign-in failed');
          } catch { setErr('Google sign-in could not complete (popup blocked or network).'); }
          finally { setBusy(false); }
        }}
      >
        {busy ? '…' : label}
      </button>
      {err ? <p className="err" role="alert">{err}</p> : null}
    </>
  );
}
