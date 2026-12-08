'use client';
/* API keys + webhook subscriptions for the studio dashboard.
   Raw key/secret are shown exactly once (creation response), then only prefixes. */
import { useEffect, useState } from 'react';

type KeyRow = { id: number; name: string; key_prefix: string; last_used_at: string | null; revoked_at: string | null; created_at: string };
type HookRow = { id: number; url: string; events: string[]; active: boolean; last_status: number | null; last_delivery_at: string | null; created_at: string };

const EVENTS = ['submission.updated', 'submission.published', 'submission.removed'];

export default function DevIntegrations({ studioId }: { studioId: number | null }) {
  const [keys, setKeys] = useState<KeyRow[]>([]);
  const [hooks, setHooks] = useState<HookRow[]>([]);
  const [keyName, setKeyName] = useState('');
  const [hookUrl, setHookUrl] = useState('');
  const [hookEvents, setHookEvents] = useState<string[]>(['submission.updated', 'submission.published']);
  const [freshKey, setFreshKey] = useState<string | null>(null);
  const [freshSecret, setFreshSecret] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!studioId) return;
    Promise.all([
      fetch('/api/dev/keys').then((r) => (r.ok ? r.json() : { keys: [] })),
      fetch('/api/dev/webhooks').then((r) => (r.ok ? r.json() : { webhooks: [] }))
    ]).then(([k, w]) => { setKeys(k.keys ?? []); setHooks(w.webhooks ?? []); });
  }, [studioId]);

  async function api(path: string, init?: RequestInit) {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(path, { ...init, headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) } });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg({ kind: 'err', text: j.error ?? `Request failed (${r.status}).` }); return null; }
      return j;
    } catch { setMsg({ kind: 'err', text: 'Network error.' }); return null; }
    finally { setBusy(false); }
  }

  async function createKey() {
    if (keyName.trim().length < 2) { setMsg({ kind: 'err', text: 'Name must be at least 2 characters.' }); return; }
    const j = await api('/api/dev/keys', { method: 'POST', body: JSON.stringify({ name: keyName }) });
    if (j) {
      setFreshKey(j.key); setKeyName('');
      setKeys((k) => [j.keyRow, ...k]);
      setMsg({ kind: 'ok', text: 'Key created — copy it now, it will not be shown again.' });
    }
  }

  async function revokeKey(id: number) {
    const j = await api(`/api/dev/keys?id=${id}`, { method: 'DELETE' });
    if (j) {
      setKeys((k) => k.map((x) => (x.id === id ? { ...x, revoked_at: new Date().toISOString() } : x)));
      setMsg({ kind: 'ok', text: 'Key revoked.' });
    }
  }

  async function createHook() {
    if (!/^https?:\/\/\S+$/i.test(hookUrl)) { setMsg({ kind: 'err', text: 'Enter a valid http(s) URL.' }); return; }
    const j = await api('/api/dev/webhooks', { method: 'POST', body: JSON.stringify({ url: hookUrl, events: hookEvents }) });
    if (j) {
      setFreshSecret(j.secret); setHookUrl('');
      setHooks((h) => [j.webhook, ...h]);
      setMsg({ kind: 'ok', text: 'Webhook created — copy the signing secret now.' });
    }
  }

  async function removeHook(id: number) {
    const j = await api(`/api/dev/webhooks?id=${id}`, { method: 'DELETE' });
    if (j) { setHooks((h) => h.filter((x) => x.id !== id)); setMsg({ kind: 'ok', text: 'Webhook deleted.' }); }
  }

  if (!studioId) return null;

  return (
    <section className="panel mt-6 p-5" data-testid="dev-integrations">
      <h2 className="text-lg font-bold">API keys &amp; webhooks</h2>
      <p className="mut tiny mt-1">
        Authenticate server-to-server calls with <code>Authorization: Bearer gvk_…</code> on{' '}
        <code>GET /api/dev/remote</code>, and receive signed events when admins review your submissions.
        Full reference in the <a className="navlink" href="/developers/api">API docs</a>.
      </p>

      {msg ? <p className={msg.kind === 'ok' ? 'ok-msg tiny mt-3' : 'err tiny mt-3'} role="status">{msg.text}</p> : null}

      {freshKey ? (
        <div className="mt-3 rounded-lg border p-3" style={{ borderColor: 'var(--green)', background: 'color-mix(in srgb, var(--green) 8%, transparent)' }}>
          <p className="tiny ok-msg" role="alert">New API key — copy it now, it will not be shown again:</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code className="tiny select-all break-all" style={{ wordBreak: 'break-all' }}>{freshKey}</code>
            <button type="button" className="btn ghost small" onClick={() => { navigator.clipboard?.writeText(freshKey); setMsg({ kind: 'ok', text: 'Copied.' }); }}>Copy</button>
            <button type="button" className="btn ghost small" onClick={() => setFreshKey(null)}>Dismiss</button>
          </div>
        </div>
      ) : null}

      {freshSecret ? (
        <div className="mt-3 rounded-lg border p-3" style={{ borderColor: 'var(--violet)', background: 'color-mix(in srgb, var(--violet) 8%, transparent)' }}>
          <p className="tiny" role="alert" style={{ color: 'var(--brand-2)' }}>Webhook signing secret — copy it now:</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code className="tiny select-all" style={{ wordBreak: 'break-all' }}>{freshSecret}</code>
            <button type="button" className="btn ghost small" onClick={() => { navigator.clipboard?.writeText(freshSecret); setMsg({ kind: 'ok', text: 'Copied.' }); }}>Copy</button>
            <button type="button" className="btn ghost small" onClick={() => setFreshSecret(null)}>Dismiss</button>
          </div>
        </div>
      ) : null}

      {/* ---- API keys ---- */}
      <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
        <label className="grid gap-1">
          <span className="tiny mut">New key name</span>
          <input className="input" value={keyName} onChange={(e) => setKeyName(e.target.value)} placeholder="CI dashboard, analytics bot…" maxLength={60} />
        </label>
        <button type="button" className="btn" onClick={createKey} disabled={busy}>{busy ? 'Working…' : 'Create key'}</button>
      </div>

      <ul className="mt-3 grid gap-2" data-testid="dev-keys-list">
        {keys.length === 0 ? <li className="tiny mut">No API keys yet.</li> : null}
        {keys.map((k) => (
          <li key={k.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5" style={{ borderColor: 'var(--line)' }}>
            <div className="min-w-0">
              <strong className="tiny">{k.name}</strong>{' '}
              <code className="tiny mut">{k.key_prefix}…</code>
              <div className="tiny mut">
                {k.revoked_at ? 'revoked' : <>created {k.created_at.slice(0, 10)}{k.last_used_at ? ` · last used ${k.last_used_at.slice(0, 10)}` : ' · never used'}</>}
              </div>
            </div>
            {!k.revoked_at ? (
              <button type="button" className="btn ghost small" onClick={() => revokeKey(k.id)} disabled={busy}>Revoke</button>
            ) : <span className="badge">revoked</span>}
          </li>
        ))}
      </ul>

      {/* ---- webhooks ---- */}
      <h3 className="mt-6 text-base font-bold">Webhooks</h3>
      <div className="mt-2 grid gap-3">
        <label className="grid gap-1">
          <span className="tiny mut">Endpoint URL (https recommended)</span>
          <input className="input" value={hookUrl} onChange={(e) => setHookUrl(e.target.value)} placeholder="https://example.com/hooks/gameverse" maxLength={500} />
        </label>
        <fieldset className="grid gap-1.5">
          <legend className="tiny mut">Events</legend>
          <div className="flex flex-wrap gap-3">
            {EVENTS.map((ev) => (
              <label key={ev} className="tiny flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={hookEvents.includes(ev)}
                  onChange={(e) => setHookEvents((s) => (e.target.checked ? [...s, ev] : s.filter((x) => x !== ev)))}
                />
                <code>{ev}</code>
              </label>
            ))}
          </div>
        </fieldset>
        <button type="button" className="btn" onClick={createHook} disabled={busy || hookEvents.length === 0}>{busy ? 'Working…' : 'Add webhook'}</button>
      </div>

      <ul className="mt-3 grid gap-2" data-testid="dev-hooks-list">
        {hooks.length === 0 ? <li className="tiny mut">No webhooks yet.</li> : null}
        {hooks.map((w) => (
          <li key={w.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5" style={{ borderColor: 'var(--line)' }}>
            <div className="min-w-0">
              <code className="tiny break-all">{w.url}</code>
              <div className="tiny mut">
                {w.events.join(', ')} · last status:{' '}
                {w.last_status === null ? 'never' : (w.last_status >= 200 && w.last_status < 300 ? `${w.last_status} ok` : `${w.last_status}`)}
                {w.last_delivery_at ? ` · ${w.last_delivery_at.slice(0, 16).replace('T', ' ')}` : ''}
              </div>
            </div>
            <button type="button" className="btn ghost small" onClick={() => removeHook(w.id)} disabled={busy}>Delete</button>
          </li>
        ))}
      </ul>

      <p className="tiny mut mt-4">
        Payload: <code>{`{ event, submission_id, sent_at, … }`}</code> · verify with{' '}
        <code>HMAC-SHA256(body, secret)</code> against header <code>x-gv-event-signature: sha256=…</code>.
        One automatic retry after 2s on network error or 5xx.
      </p>
    </section>
  );
}
