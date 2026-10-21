'use client';
import { useCallback, useState } from 'react';
import { googleIdToken } from '@/lib/firebase-client';
import CaptchaBox from '@/components/auth/CaptchaBox';

/* Studio admin gate: robot check + Google-first (server verifies token + ADMIN_EMAIL), email-code fallback. */
export default function AdminGate() {
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [cap, setCap] = useState<{ id: string; answer: string }>({ id: '', answer: '' });
  const onValid = useCallback((id: string, answer: string) => setCap({ id, answer }), []);

  const google = async () => {
    setBusy(true); setMsg(null);
    try {
      const { token } = await googleIdToken();
      const r = await fetch('/api/admin/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step: 'google', idToken: token, captchaId: cap.id, captchaAnswer: cap.answer }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) window.location.reload();
      else setMsg({ ok: false, text: j.error ?? 'Rejected.' });
    } catch { setMsg({ ok: false, text: 'Google sign-in could not complete.' }); }
    finally { setBusy(false); }
  };

  return (
    <div className="panel glow mx-auto mt-16 max-w-md p-6">
      <h1 className="text-xl font-extrabold">Studio sign-in</h1>
      <p className="mut tiny mt-2">Restricted area. Pass the robot check, then sign in with the studio Google account — or request a 6-digit email code.</p>
      <div className="mt-4"><CaptchaBox label="Code" onValid={onValid} /></div>
      <button className="btn mt-4 w-full" disabled={busy} onClick={google}>{busy ? 'Connecting…' : 'Continue with Google'}</button>
      <p className="mut tiny" style={{ textAlign: 'center', margin: '12px 0' }}>— or —</p>
      {step === 1 ? (
        <form onSubmit={async (e) => {
          e.preventDefault(); setBusy(true);
          const r = await fetch('/api/admin/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step: 'request', email, captchaId: cap.id, captchaAnswer: cap.answer }) });
          const j = await r.json().catch(() => ({}));
          setBusy(false);
          if (r.ok && j.ok) { setStep(2); setMsg({ ok: true, text: 'Code sent. Check your inbox.' }); }
          else setMsg({ ok: false, text: j.error ?? 'Error' });
        }}>
          <label className="tiny mut" htmlFor="g-email">Admin email</label>
          <input id="g-email" className="input mt-1" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn mt-3 w-full" disabled={busy}>{busy ? 'Sending…' : 'Send code'}</button>
        </form>
      ) : (
        <form onSubmit={async (e) => {
          e.preventDefault(); setBusy(true);
          const r = await fetch('/api/admin/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step: 'verify', email, code }) });
          const j = await r.json().catch(() => ({}));
          setBusy(false);
          if (r.ok && j.ok) window.location.reload();
          else setMsg({ ok: false, text: j.error ?? 'Error' });
        }}>
          <label className="tiny mut" htmlFor="g-code">6-digit code</label>
          <input id="g-code" className="input mt-1" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="btn mt-3 w-full" disabled={busy}>{busy ? 'Verifying…' : 'Verify & enter'}</button>
        </form>
      )}
      {msg ? <p className={msg.ok ? 'ok-msg' : 'err'} role={msg.ok ? 'status' : 'alert'} style={{ marginTop: 10 }}>{msg.text}</p> : null}
    </div>
  );
}
