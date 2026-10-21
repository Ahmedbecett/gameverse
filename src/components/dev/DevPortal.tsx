'use client';
import { useState } from 'react';
import Link from 'next/link';

/* Full self-service developer portal UI (spec mandatory feature):
   studio profile, submissions with the Draft → Submitted → Under Review →
   Approved/Rejected → Published workflow, secure build uploads, cover art,
   real statistics, audit events — all wired to the live backend. */

export type StudioProp = {
  id: number; studio_name: string; contact_email: string; website: string;
  bio: string; ad_prefs: string; monetization: string;
} | null;

export type SubmissionProp = {
  id: number; title: string; description: string; instructions: string;
  category_name: string | null; devices: string[]; ownership: string;
  play_url: string; build_entry: string; build_files: number; build_size: number;
  version: number; status: string; review_notes: string;
  security_report: Record<string, unknown>; published_slug: string | null; updated_at: string;
};

type Props = {
  userEmail: string;
  isAdmin: boolean;
  studio: StudioProp;
  submissions: SubmissionProp[];
  categories: { name: string; slug: string }[];
};

const STATUS_STYLE: Record<string, string> = {
  draft: '', submitted: 'ok', under_review: 'ok', approved: 'ok',
  rejected: 'bad', published: 'ok', suspended: 'bad', removed: 'bad'
};

type Stats = { slug?: string; launches: string; pageviews: string; reviews: string; rating_avg: string | null; favorites: string; players: string } | null;

export default function DevPortal({ userEmail, isAdmin, studio, submissions, categories }: Props) {
  const [subs, setSubs] = useState<SubmissionProp[]>(submissions);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState('');
  const [expanded, setExpanded] = useState<number | null>(null);
  const [details, setDetails] = useState<Record<number, { events: { actor: string; action: string; note: string; created_at: string }[]; files: { path: string; size: number }[] }>>({});
  const [stats, setStats] = useState<Record<number, { stats: Stats; revenueShare: { active: boolean; note: string } }>>({});

  // studio form
  const [st, setSt] = useState({
    studioName: studio?.studio_name ?? '', contactEmail: studio?.contact_email ?? userEmail,
    website: studio?.website ?? '', bio: studio?.bio ?? '',
    adPrefs: studio?.ad_prefs ?? 'standard', monetization: studio?.monetization ?? 'none'
  });
  // new submission form
  const [nw, setNw] = useState({ title: '', description: '', instructions: '', categorySlug: '', ownership: '', playUrl: '', desktop: true, mobile: false });

  const note = (kind: 'ok' | 'err', text: string) => setMsg({ kind, text });

  async function api(path: string, init?: RequestInit): Promise<{ status: number; json: any }> {
    const r = await fetch(path, init);
    const json = await r.json().catch(() => ({}));
    return { status: r.status, json };
  }

  async function refresh() {
    const r = await api('/api/dev/submissions');
    if (r.status === 200) setSubs(r.json.submissions.map((s: any) => ({
      id: s.id, title: s.title, description: s.description, instructions: s.instructions,
      category_name: s.category_name ?? null, devices: s.devices, ownership: s.ownership,
      play_url: s.play_url, build_entry: s.build_entry, build_files: s.build_files, build_size: s.build_size,
      version: s.version, status: s.status, review_notes: s.review_notes,
      security_report: s.security_report, published_slug: s.published_slug ?? null, updated_at: s.updated_at
    })));
  }

  async function saveStudio() {
    setBusy('studio');
    const r = await api('/api/dev/studio', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(st) });
    setBusy('');
    r.status === 200 ? note('ok', 'Studio profile saved.') : note('err', r.json.error ?? 'Could not save studio.');
    if (r.status === 200) setTimeout(() => window.location.reload(), 700);
  }

  async function createSubmission() {
    setBusy('new');
    const devices = [nw.desktop ? 'desktop' : null, nw.mobile ? 'mobile' : null].filter(Boolean) as string[];
    const r = await api('/api/dev/submissions', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: nw.title, description: nw.description, instructions: nw.instructions, categorySlug: nw.categorySlug, ownership: nw.ownership, playUrl: nw.playUrl, devices })
    });
    setBusy('');
    if (r.status === 201) {
      note('ok', `Draft "${nw.title}" created — upload a build or set a playable URL, then submit for review.`);
      setNw({ title: '', description: '', instructions: '', categorySlug: '', ownership: '', playUrl: '', desktop: true, mobile: false });
      await refresh();
    } else note('err', r.json.error ?? 'Could not create the submission.');
  }

  async function uploadBuild(id: number, file: File | undefined) {
    if (!file) return;
    setBusy(`build-${id}`);
    const fd = new FormData();
    fd.append('file', file);
    const r = await fetch(`/api/dev/submissions/${id}/build`, { method: 'POST', body: fd });
    const json = await r.json().catch(() => ({}));
    setBusy('');
    if (r.status === 200) note('ok', `Build accepted: ${json.report?.files ?? 0} files passed all automated security checks.`);
    else note('err', json.report?.reasons?.join(' ') || json.error || 'Build rejected by the security scan.');
    await refresh();
  }

  async function uploadCover(id: number, file: File | undefined) {
    if (!file) return;
    setBusy(`cover-${id}`);
    const fd = new FormData();
    fd.append('file', file);
    const r = await fetch(`/api/dev/submissions/${id}/screenshot`, { method: 'POST', body: fd });
    const json = await r.json().catch(() => ({}));
    setBusy('');
    r.status === 200 ? note('ok', 'Cover screenshot saved.') : note('err', json.error ?? 'Cover upload failed.');
  }

  async function setPlayUrl(id: number) {
    const url = window.prompt('Approved https playable URL you are authorized to distribute:');
    if (!url) return;
    setBusy(`url-${id}`);
    const r = await api(`/api/dev/submissions/${id}/build`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ playUrl: url }) });
    setBusy('');
    r.status === 200 ? note('ok', 'Playable URL recorded — admins will verify availability and rights.') : note('err', r.json.error ?? 'Could not save URL.');
    await refresh();
  }

  async function submitForReview(id: number) {
    setBusy(`submit-${id}`);
    const r = await api(`/api/dev/submissions/${id}/submit`, { method: 'POST' });
    setBusy('');
    r.status === 200 ? note('ok', 'Submitted for admin review — you will see feedback here.') : note('err', r.json.error ?? 'Could not submit.');
    await refresh();
  }

  async function deleteSub(id: number) {
    if (!window.confirm('Delete this submission and its uploaded build? This cannot be undone.')) return;
    setBusy(`del-${id}`);
    const r = await api(`/api/dev/submissions/${id}`, { method: 'DELETE' });
    setBusy('');
    r.status === 200 ? note('ok', 'Submission deleted.') : note('err', r.json.error ?? 'Could not delete.');
    await refresh();
  }

  async function toggleExpand(id: number) {
    if (expanded === id) { setExpanded(null); return; }
    setExpanded(id);
    if (!details[id]) {
      const r = await api(`/api/dev/submissions/${id}`);
      if (r.status === 200) setDetails((d) => ({ ...d, [id]: { events: r.json.events, files: r.json.files } }));
    }
  }

  async function loadStats(id: number) {
    const r = await api(`/api/dev/submissions/${id}/stats`);
    if (r.status === 200) setStats((s) => ({ ...s, [id]: r.json }));
    else note('err', r.json.error ?? 'Could not load stats.');
  }

  const fmtBytes = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
  const editable = (s: SubmissionProp) => ['draft', 'rejected'].includes(s.status);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold" data-testid="dev-dashboard">Developer dashboard</h1>
          <p className="mut tiny mt-1">{studio ? `${studio.studio_name} · ${userEmail}` : userEmail} {isAdmin ? <span className="badge ok">admin</span> : null}</p>
        </div>
        <Link className="navlink tiny" href="/developers">Publishing guide →</Link>
      </div>

      {msg ? (
        <p className="panel mt-4 p-3 tiny" data-testid="dev-msg" style={{ borderColor: msg.kind === 'ok' ? 'var(--green)' : 'var(--danger)', color: msg.kind === 'ok' ? 'var(--green)' : 'var(--danger)' }}>
          {msg.text}
        </p>
      ) : null}

      {/* ---- studio profile ---- */}
      <section className="panel mt-6 p-5" data-testid="dev-studio">
        <h2 className="text-lg font-bold">{studio ? 'Studio profile' : 'Create your studio profile'}</h2>
        <p className="mut tiny mt-1">Required before submitting games. This is the public attribution shown on your published games.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 tiny">Studio / developer name *
            <input className="input" value={st.studioName} onChange={(e) => setSt({ ...st, studioName: e.target.value })} maxLength={80} />
          </label>
          <label className="flex flex-col gap-1 tiny">Contact email *
            <input className="input" type="email" value={st.contactEmail} onChange={(e) => setSt({ ...st, contactEmail: e.target.value })} maxLength={254} />
          </label>
          <label className="flex flex-col gap-1 tiny">Website / portfolio
            <input className="input" value={st.website} onChange={(e) => setSt({ ...st, website: e.target.value })} placeholder="https://…" maxLength={300} />
          </label>
          <label className="flex flex-col gap-1 tiny">Advertising preference
            <select className="input" value={st.adPrefs} onChange={(e) => setSt({ ...st, adPrefs: e.target.value })}>
              <option value="standard">Standard display ads around my games</option>
              <option value="rewarded-where-supported">Rewarded ads where supported</option>
              <option value="none">No ads on my pages if avoidable</option>
            </select>
          </label>
          <label className="flex flex-col gap-2 tiny sm:col-span-2">Short bio / portfolio summary
            <textarea className="input" rows={2} value={st.bio} onChange={(e) => setSt({ ...st, bio: e.target.value })} maxLength={1000} />
          </label>
          <label className="flex flex-col gap-1 tiny">Proposed monetization model
            <select className="input" value={st.monetization} onChange={(e) => setSt({ ...st, monetization: e.target.value })}>
              <option value="none">None for now</option>
              <option value="ads">Advertising</option>
              <option value="premium-features">Optional premium features</option>
              <option value="both">Ads + premium features</option>
            </select>
          </label>
        </div>
        <button className="btn mt-4" disabled={busy === 'studio'} onClick={saveStudio}>{studio ? 'Save changes' : 'Create studio'} {busy === 'studio' ? '…' : ''}</button>
      </section>

      {/* ---- new submission ---- */}
      <section className="panel mt-6 p-5" data-testid="dev-new">
        <h2 className="text-lg font-bold">Submit a new game</h2>
        {!studio ? <p className="mut tiny mt-2">Create your studio profile first, then this form unlocks.</p> : (
          <>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 tiny">Game title *
                <input className="input" value={nw.title} onChange={(e) => setNw({ ...nw, title: e.target.value })} maxLength={120} />
              </label>
              <label className="flex flex-col gap-1 tiny">Genre / category
                <select className="input" value={nw.categorySlug} onChange={(e) => setNw({ ...nw, categorySlug: e.target.value })}>
                  <option value="">— select —</option>
                  {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-2 tiny sm:col-span-2">Short description * (shown on the game card)
                <textarea className="input" rows={2} value={nw.description} onChange={(e) => setNw({ ...nw, description: e.target.value })} maxLength={500} />
              </label>
              <label className="flex flex-col gap-2 tiny sm:col-span-2">Controls / instructions
                <textarea className="input" rows={2} value={nw.instructions} onChange={(e) => setNw({ ...nw, instructions: e.target.value })} maxLength={1000} />
              </label>
              <label className="flex flex-col gap-2 tiny sm:col-span-2">Ownership / distribution-rights declaration *
                <textarea className="input" rows={2} value={nw.ownership} onChange={(e) => setNw({ ...nw, ownership: e.target.value })} placeholder="I developed this game and own all rights / I hold written permission from …" maxLength={1000} />
              </label>
              <label className="flex flex-col gap-1 tiny">Approved playable URL (optional — instead of a ZIP)
                <input className="input" value={nw.playUrl} onChange={(e) => setNw({ ...nw, playUrl: e.target.value })} placeholder="https://…" maxLength={300} />
              </label>
              <div className="flex items-end gap-4 tiny pb-2">
                <label className="flex items-center gap-2"><input type="checkbox" checked={nw.desktop} onChange={(e) => setNw({ ...nw, desktop: e.target.checked })} /> Desktop</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={nw.mobile} onChange={(e) => setNw({ ...nw, mobile: e.target.checked })} /> Mobile</label>
              </div>
            </div>
            <button className="btn mt-4" disabled={busy === 'new'} onClick={createSubmission}>Create draft {busy === 'new' ? '…' : ''}</button>
          </>
        )}
      </section>

      {/* ---- submissions ---- */}
      <section className="mt-6" data-testid="dev-subs">
        <h2 className="text-lg font-bold">Your submissions</h2>
        {subs.length === 0 ? <p className="mut tiny mt-2">No submissions yet.</p> : (
          <ul className="mt-3 flex flex-col gap-3">
            {subs.map((s) => (
              <li key={s.id} className="panel p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <strong>{s.title}</strong>
                  <span className={`badge ${STATUS_STYLE[s.status] ?? ''}`} data-testid={`status-${s.id}`}>{s.status.replace('_', ' ')}</span>
                  <span className="mut tiny">v{s.version} · {s.build_files > 0 ? `${s.build_files} files, ${fmtBytes(s.build_size)}` : s.play_url ? 'external URL' : 'no build yet'}</span>
                  <span className="mut tiny ms-auto">#{s.id} · {new Date(s.updated_at).toISOString().slice(0, 10)}</span>
                </div>

                {s.status === 'rejected' && s.review_notes ? <p className="tiny mt-2" style={{ color: 'var(--danger)' }} data-testid={`notes-${s.id}`}>Moderation feedback: {s.review_notes}</p> : null}
                {s.status === 'published' && s.published_slug ? (
                  <p className="tiny mt-2" style={{ color: 'var(--green)' }}>
                    🎉 Live at <Link className="navlink" href={`/games/${s.published_slug}`}>/games/{s.published_slug}</Link>
                    <button className="btn ghost small ms-3" onClick={() => loadStats(s.id)}>Show real stats</button>
                  </p>
                ) : null}
                {s.status === 'suspended' ? <p className="tiny mt-2" style={{ color: 'var(--danger)' }}>Suspended by moderation{s.review_notes ? `: ${s.review_notes}` : '.'}</p> : null}

                {stats[s.id] ? (
                  <div className="panel mt-3 p-3 tiny" data-testid={`stats-${s.id}`}>
                    {stats[s.id].stats ? (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        <span>Launches: <strong>{stats[s.id].stats!.launches}</strong></span>
                        <span>Page visits: <strong>{stats[s.id].stats!.pageviews}</strong></span>
                        <span>Distinct players: <strong>{stats[s.id].stats!.players}</strong></span>
                        <span>Favorites: <strong>{stats[s.id].stats!.favorites}</strong></span>
                        <span>Reviews: <strong>{stats[s.id].stats!.reviews}</strong></span>
                        <span>Rating avg: <strong>{stats[s.id].stats!.rating_avg ? Number(stats[s.id].stats!.rating_avg).toFixed(2) : '—'}</strong></span>
                      </div>
                    ) : <p className="mut">Not published yet — statistics appear after launch.</p>}
                    <p className="mut mt-2" data-testid={`revshare-${s.id}`}>💰 Revenue share: <strong>{stats[s.id].revenueShare.active ? 'ACTIVE' : 'not active yet'}</strong> — {stats[s.id].revenueShare.note}</p>
                  </div>
                ) : null}

                <div className="mt-3 flex flex-wrap gap-2">
                  {editable(s) ? (
                    <>
                      <label className="btn ghost small" data-testid={`upload-${s.id}`}>
                        {busy === `build-${s.id}` ? 'Scanning…' : s.build_entry ? 'Replace ZIP build' : 'Upload ZIP build'}
                        <input type="file" accept=".zip" hidden disabled={busy !== ''} onChange={(e) => uploadBuild(s.id, e.target.files?.[0])} />
                      </label>
                      <label className="btn ghost small">
                        {busy === `cover-${s.id}` ? 'Uploading…' : 'Upload cover (PNG/JPG/WebP)'}
                        <input type="file" accept=".png,.jpg,.jpeg,.webp" hidden disabled={busy !== ''} onChange={(e) => uploadCover(s.id, e.target.files?.[0])} />
                      </label>
                      <button className="btn ghost small" disabled={busy !== ''} onClick={() => setPlayUrl(s.id)}>Set playable URL</button>
                      <button className="btn green small" disabled={busy !== ''} onClick={() => submitForReview(s.id)} data-testid={`send-${s.id}`}>Submit for review</button>
                      <button className="btn ghost small" style={{ color: 'var(--danger)' }} disabled={busy !== ''} onClick={() => deleteSub(s.id)}>Delete</button>
                    </>
                  ) : null}
                  {isAdmin && ['submitted', 'under_review', 'approved'].includes(s.status) ? (
                    <Link className="btn small" href="/admin/submissions">Review in admin</Link>
                  ) : null}
                  {(isAdmin || s.status === 'published') && (s.build_entry || s.play_url) ? (
                    <a className="btn ghost small" href={s.build_entry ? `/api/dev-build/${s.id}/${s.build_entry}` : s.play_url} target="_blank" rel="noopener noreferrer">Preview</a>
                  ) : null}
                  <button className="btn ghost small" onClick={() => toggleExpand(s.id)} data-testid={`expand-${s.id}`}>{expanded === s.id ? 'Hide details' : 'Details & audit trail'}</button>
                </div>

                {expanded === s.id ? (
                  <div className="mt-3 border-t pt-3 tiny" style={{ borderColor: 'var(--line)' }}>
                    <p className="mut">Description: {s.description}</p>
                    {s.instructions ? <p className="mut mt-1">Controls: {s.instructions}</p> : null}
                    <p className="mut mt-1">Devices: {s.devices.join(', ')}{s.category_name ? ` · Category: ${s.category_name}` : ''}</p>
                    <p className="mut mt-1">Rights declaration: {s.ownership}</p>
                    {s.security_report && Object.keys(s.security_report).length > 0 ? (
                      <div className="mt-2" data-testid={`report-${s.id}`}>
                        <p>Security report: <span className={`badge ${String((s.security_report as any).verdict) === 'pass' ? 'ok' : 'bad'}`}>{String((s.security_report as any).verdict ?? '—')}</span>
                          {(s.security_report as any).files ? <span className="mut"> · {(s.security_report as any).files} files · {fmtBytes((s.security_report as any).totalBytes ?? 0)}</span> : null}</p>
                        {(s.security_report as any).reasons?.length ? <p style={{ color: 'var(--danger)' }}>Rejected: {(s.security_report as any).reasons.join(' · ')}</p> : null}
                        {(s.security_report as any).warnings?.length ? <p className="mut">Warnings: {(s.security_report as any).warnings.join(' · ')}</p> : null}
                      </div>
                    ) : null}
                    {details[s.id]?.files?.length ? <p className="mut mt-2">Build files: {details[s.id].files.slice(0, 30).map((f) => `${f.path} (${fmtBytes(f.size)})`).join(', ')}{details[s.id].files.length > 30 ? ' …' : ''}</p> : null}
                    {details[s.id]?.events?.length ? (
                      <div className="mt-2" data-testid={`events-${s.id}`}>
                        <p className="font-bold">Audit trail</p>
                        <ul className="mut mt-1 list-disc ps-5">
                          {details[s.id].events.map((e, i) => <li key={i}>{new Date(e.created_at).toISOString().slice(0, 16).replace('T', ' ')} — <strong>{e.action}</strong> by {e.actor}{e.note ? `: ${e.note}` : ''}</li>)}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
