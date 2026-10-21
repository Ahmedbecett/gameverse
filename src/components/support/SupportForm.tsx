'use client';
import { useState } from 'react';

type Labels = { name: string; email: string; message: string; send: string; ok: string; err: string };

/* Help-center contact form → POST /api/support (stored + forwarded to the owner inbox). */
export default function SupportForm({ labels, defaultEmail }: { labels: Labels; defaultEmail?: string }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState(defaultEmail ?? '');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const r = await fetch('/api/support', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email, message }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { setMsg({ ok: true, text: labels.ok }); setName(''); setMessage(''); }
      else setMsg({ ok: false, text: j.error ?? labels.err });
    } catch { setMsg({ ok: false, text: labels.err }); }
    finally { setBusy(false); }
  };

  return (
    <form className="panel glow p-6" onSubmit={submit} data-testid="support-form">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="tiny mut" htmlFor="sp-name">{labels.name}</label>
          <input id="sp-name" className="input mt-1" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
        </div>
        <div>
          <label className="tiny mut" htmlFor="sp-email">{labels.email}</label>
          <input id="sp-email" className="input mt-1" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} required />
        </div>
      </div>
      <label className="tiny mut mt-3 block" htmlFor="sp-msg">{labels.message}</label>
      <textarea id="sp-msg" className="input mt-1" rows={5} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} required />
      <div className="mt-4 flex items-center gap-3">
        <button className="btn" type="submit" disabled={busy}>{busy ? '…' : labels.send}</button>
        {msg ? <span className={msg.ok ? 'ok-msg' : 'err'}>{msg.text}</span> : null}
      </div>
    </form>
  );
}
