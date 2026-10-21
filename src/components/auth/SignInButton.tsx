'use client';
import { useCallback, useState } from 'react';
import { googleIdToken } from '@/lib/firebase-client';
import CaptchaBox from './CaptchaBox';

/* Entry requires a human check + Google account: captcha first, then Google sign-in. */
export default function SignInButton({ label, captchaLabel }: { label: string; captchaLabel: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [cap, setCap] = useState<{ id: string; answer: string }>({ id: '', answer: '' });
  const onValid = useCallback((id: string, answer: string) => setCap({ id, answer }), []);
  const ready = cap.id !== '' && cap.answer.trim().length >= 4;

  return (
    <div className="flex flex-col gap-3">
      <CaptchaBox label={captchaLabel} onValid={onValid} />
      <button
        className="btn"
        disabled={busy || !ready}
        onClick={async () => {
          setBusy(true); setErr('');
          try {
            const { token, name, photo } = await googleIdToken();
            const r = await fetch('/api/auth/session', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ idToken: token, name, photo, captchaId: cap.id, captchaAnswer: cap.answer })
            });
            if (r.ok) window.location.reload();
            else setErr((await r.json().catch(() => ({})))?.error ?? 'Sign-in failed');
          } catch { setErr('Google sign-in could not complete (popup blocked or network).'); }
          finally { setBusy(false); }
        }}
      >
        {busy ? '…' : label}
      </button>
      {!ready ? <p className="mut tiny">Solve the code above to enable sign-in.</p> : null}
      {err ? <p className="err" role="alert">{err}</p> : null}
    </div>
  );
}
