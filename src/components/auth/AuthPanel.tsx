'use client';
import { useCallback, useState } from 'react';
import CaptchaBox from './CaptchaBox';

/* Owner directive: player entry is Gmail-only via Brevo email codes — no phone, no Google.
   Robot check first, then a 6-digit code proves inbox ownership. */
export default function AuthPanel({ labels, returnTo = '/' }: { labels: { captcha: string; mail: string; mailSend: string; verify: string; hint: string; back: string }; returnTo?: string }) {
  const [cap, setCap] = useState<{ id: string; answer: string }>({ id: '', answer: '' });
  const onValid = useCallback((id: string, answer: string) => setCap({ id, answer }), []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [step, setStep] = useState<1 | 2>(1);
  const [mail, setMail] = useState('');
  const [code, setCode] = useState('');

  const ready = cap.id !== '' && cap.answer.trim().length >= 4;

  const mailRequest = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    const r = await fetch('/api/auth/email', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step: 'request', email: mail, captchaId: cap.id, captchaAnswer: cap.answer }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) setStep(2);
    else setErr(j.error ?? 'Error');
  };
  const mailVerify = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    const r = await fetch('/api/auth/email', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step: 'verify', email: mail, code }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) window.location.href = returnTo;
    else setErr(j.error ?? 'Error');
  };

  return (
    <div className="flex flex-col gap-3" data-testid="email-only-gate">
      <CaptchaBox label={labels.captcha} onValid={onValid} />
      {step === 1 ? (
        <form className="flex flex-wrap gap-2" onSubmit={mailRequest}>
          <input className="input" style={{ flex: 1, minWidth: 190 }} type="email" placeholder="your.name@gmail.com" value={mail} onChange={(e) => setMail(e.target.value)} aria-label={labels.mail} required />
          <button className="btn" disabled={busy || !ready} type="submit">{busy ? '…' : labels.mailSend}</button>
        </form>
      ) : (
        <form className="flex flex-wrap gap-2" onSubmit={mailVerify}>
          <input className="input" style={{ width: 130 }} inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="______" value={code} onChange={(e) => setCode(e.target.value)} aria-label={labels.verify} required />
          <button className="btn" disabled={busy} type="submit">{busy ? '…' : labels.verify}</button>
          <button className="btn ghost" type="button" onClick={() => setStep(1)}>{labels.back}</button>
        </form>
      )}
      {!ready ? <p className="mut tiny">{labels.hint}</p> : null}
      {err ? <p className="err" role="alert">{err}</p> : null}
    </div>
  );
}
