'use client';
import { useState } from 'react';

/* Partnership & licensing inquiry form (spec §F). Real submission: stored in the
   platform DB, forwarded to the owner's business inbox, rate limited. */
const KINDS = [
  ['html5-games', 'HTML5 browser games'],
  ['official-embeds', 'Official game embeds / SDK'],
  ['catalog-licensing', 'Authorized catalog licensing'],
  ['download-distribution', 'Download distribution agreement'],
  ['original-development', 'Original game development'],
  ['sponsored-games', 'Sponsored games (clearly labeled)'],
  ['exclusive-releases', 'Exclusive releases'],
  ['ads-revenue-share', 'Advertising / revenue-share'],
  ['cross-promotion', 'Cross-promotion & marketing']
] as const;

export default function InquiryForm() {
  const [f, setF] = useState({ company: '', email: '', website: '', kind: 'html5-games', message: '' });
  const [state, setState] = useState<{ kind: 'idle' | 'busy' | 'ok' | 'err'; text?: string }>({ kind: 'idle' });

  async function send() {
    setState({ kind: 'busy' });
    const r = await fetch('/api/partnerships', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 200) {
      setState({ kind: 'ok', text: `Thank you — inquiry #${j.id} was delivered to the GameVerse business team. We reply to every serious inquiry by email.` });
      setF({ company: '', email: '', website: '', kind: 'html5-games', message: '' });
    } else setState({ kind: 'err', text: j.error ?? 'Could not send the inquiry.' });
  }

  return (
    <div className="panel p-5" data-testid="partnership-form">
      <h2 className="text-xl font-bold">Partnership inquiry</h2>
      <p className="mut tiny mt-1">
        Studios, publishers and distribution networks: tell us what you have in mind. Your inquiry is stored securely and
        routed to <strong>ahmedbecetti41@gmail.com</strong>. Privacy: we use your details only to evaluate and answer this
        inquiry — see the <a className="navlink" href="/privacy">privacy policy</a>.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 tiny">Company / studio *
          <input className="input" value={f.company} maxLength={120} onChange={(e) => setF({ ...f, company: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1 tiny">Business contact email *
          <input className="input" type="email" value={f.email} maxLength={254} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1 tiny">Website
          <input className="input" value={f.website} placeholder="https://…" maxLength={300} onChange={(e) => setF({ ...f, website: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1 tiny">Type of partnership *
          <select className="input" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
            {KINDS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-2 tiny sm:col-span-2">Message * (20+ characters)
          <textarea className="input" rows={4} value={f.message} maxLength={4000} onChange={(e) => setF({ ...f, message: e.target.value })} />
        </label>
      </div>
      <button className="btn mt-4" disabled={state.kind === 'busy'} onClick={send} data-testid="partnership-send">
        {state.kind === 'busy' ? 'Sending…' : 'Send inquiry'}
      </button>
      {state.text ? <p className="tiny mt-3" data-testid="partnership-msg" style={{ color: state.kind === 'ok' ? 'var(--green)' : 'var(--danger)' }}>{state.text}</p> : null}
    </div>
  );
}
