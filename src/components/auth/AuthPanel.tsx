'use client';
import { useCallback, useState } from 'react';
import { googleIdToken } from '@/lib/firebase-client';
import CaptchaBox from './CaptchaBox';

/* Entry choices exactly as the owner's mockup: Google/Gmail or phone code (Brevo SMS),
   both behind the server-verified robot check. */
export default function AuthPanel({ labels }: { labels: { google: string; captcha: string; phone: string; send: string; verify: string; or: string; orMail: string; mail: string; mailSend: string; hint: string } }) {
  const [cap, setCap] = useState<{ id: string; answer: string }>({ id: '', answer: '' });
  const onValid = useCallback((id: string, answer: string) => setCap({ id, answer }), []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [phoneStep, setPhoneStep] = useState<1 | 2>(1);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [mailStep, setMailStep] = useState<1 | 2>(1);
  const [mail, setMail] = useState('');
  const [mailCode, setMailCode] = useState('');

  const ready = cap.id !== '' && cap.answer.trim().length >= 4;

  const google = async () => {
    setBusy(true); setErr('');
    try {
      const { token, name, photo } = await googleIdToken();
      const r = await fetch('/api/auth/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: token, name, photo, captchaId: cap.id, captchaAnswer: cap.answer }) });
      if (r.ok) window.location.reload();
      else setErr((await r.json().catch(() => ({})))?.error ?? 'Sign-in failed');
    } catch { setErr('Google sign-in could not complete (popup blocked or network).'); }
    finally { setBusy(false); }
  };

  const phoneRequest = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    const r = await fetch('/api/auth/phone', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step: 'request', phone, captchaId: cap.id, captchaAnswer: cap.answer }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) setPhoneStep(2);
    else setErr(j.error ?? 'Error');
  };
  const phoneVerify = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    const r = await fetch('/api/auth/phone', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step: 'verify', phone, code }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) window.location.reload();
    else setErr(j.error ?? 'Error');
  };

  const mailRequest = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    const r = await fetch('/api/auth/email', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step: 'request', email: mail, captchaId: cap.id, captchaAnswer: cap.answer }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) setMailStep(2);
    else setErr(j.error ?? 'Error');
  };
  const mailVerify = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    const r = await fetch('/api/auth/email', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step: 'verify', email: mail, code: mailCode }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) window.location.reload();
    else setErr(j.error ?? 'Error');
  };

  return (
    <div className="flex flex-col gap-3">
      <CaptchaBox label={labels.captcha} onValid={onValid} />
      <button className="btn" disabled={busy || !ready} onClick={google}>{busy ? '…' : labels.google}</button>
      <p className="mut tiny" style={{ textAlign: 'center' }}>{labels.or}</p>
      {phoneStep === 1 ? (
        <form className="flex flex-wrap gap-2" onSubmit={phoneRequest}>
          <input className="input" style={{ flex: 1, minWidth: 170 }} type="tel" inputMode="tel" placeholder="+213…" value={phone} onChange={(e) => setPhone(e.target.value)} aria-label={labels.phone} required />
          <button className="btn ghost" disabled={busy || !ready} type="submit">{labels.send}</button>
        </form>
      ) : (
        <form className="flex flex-wrap gap-2" onSubmit={phoneVerify}>
          <input className="input" style={{ width: 120 }} inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="______" value={code} onChange={(e) => setCode(e.target.value)} aria-label={labels.verify} required />
          <button className="btn ghost" disabled={busy} type="submit">{labels.verify}</button>
        </form>
      )}
      <p className="mut tiny" style={{ textAlign: 'center' }}>{labels.orMail}</p>
      {mailStep === 1 ? (
        <form className="flex flex-wrap gap-2" onSubmit={mailRequest}>
          <input className="input" style={{ flex: 1, minWidth: 170 }} type="email" placeholder="you@email.com" value={mail} onChange={(e) => setMail(e.target.value)} aria-label={labels.mail} required />
          <button className="btn ghost" disabled={busy || !ready} type="submit">{labels.mailSend}</button>
        </form>
      ) : (
        <form className="flex flex-wrap gap-2" onSubmit={mailVerify}>
          <input className="input" style={{ width: 120 }} inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="______" value={mailCode} onChange={(e) => setMailCode(e.target.value)} aria-label={labels.verify} required />
          <button className="btn ghost" disabled={busy} type="submit">{labels.verify}</button>
        </form>
      )}
      {!ready ? <p className="mut tiny">{labels.hint}</p> : null}
      {err ? <p className="err" role="alert">{err}</p> : null}
    </div>
  );
}
