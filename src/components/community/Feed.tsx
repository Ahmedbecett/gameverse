'use client';
/* G3 — community feed. All writes go through server APIs that re-validate
   session + membership benefit; the client only renders server truth. */
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

type Post = {
  id: number; body: string; game_id: number | null; created_at: string;
  user_id: string; username: string | null; avatar: string | null;
  reactions: number; comments: number; my_reaction: string | null;
};
type Comment = { id: number; body: string; created_at: string; username: string | null; user_id: string };

export default function CommunityFeed({ me, labels }: {
  me: { id: string; username: string | null; canPost: boolean } | null;
  labels: Record<string, string>;
}) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [openComments, setOpenComments] = useState<Record<number, Comment[]>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    const r = await fetch('/api/community/posts');
    const j = await r.json();
    setPosts(j.posts ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function submitPost() {
    setBusy(true); setError('');
    const r = await fetch('/api/community/posts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: draft }) });
    const j = await r.json();
    setBusy(false);
    if (r.status === 403) { setError(labels.needMembership); return; }
    if (!r.ok) { setError(j?.error ?? 'failed'); return; }
    setDraft(''); load();
  }

  async function react(id: number) {
    await fetch(`/api/community/posts/${id}/react`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'like' }) });
    load();
  }

  async function toggleComments(id: number) {
    if (openComments[id]) { setOpenComments((s) => ({ ...s, [id]: undefined as any })); return; }
    const r = await fetch(`/api/community/posts/${id}/comments`);
    const j = await r.json();
    setOpenComments((s) => ({ ...s, [id]: j.comments ?? [] }));
  }

  async function submitComment(id: number) {
    const body = commentDrafts[id] ?? '';
    const r = await fetch(`/api/community/posts/${id}/comments`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body }) });
    if (r.ok) { setCommentDrafts((s) => ({ ...s, [id]: '' })); const c = await fetch(`/api/community/posts/${id}/comments`); const j = await c.json(); setOpenComments((s) => ({ ...s, [id]: j.comments ?? [] })); load(); }
    else if (r.status === 403) setError(labels.needMembership);
  }

  async function report(id: number) {
    const reason = window.prompt(labels.reportReason ?? 'reason');
    if (!reason || reason.trim().length < 3) return;
    await fetch('/api/community/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ postId: id, reason }) });
  }

  return (
    <div data-testid="community-feed">
      {me?.canPost ? (
        <div className="panel mt-4 p-3">
          <textarea className="input" rows={3} maxLength={2000} placeholder={labels.placeholder} value={draft}
            onChange={(e) => setDraft(e.target.value)} aria-label={labels.placeholder} />
          <div className="mt-2 flex items-center gap-2">
            <button type="button" className="btn" data-testid="post-submit" disabled={busy || !draft.trim()} onClick={submitPost}>{labels.submit}</button>
            {error ? <span className="mut" role="alert" style={{ fontSize: 12 }}>{error}</span> : null}
          </div>
        </div>
      ) : me ? (
        <p className="mut mt-4" data-testid="post-gated">{labels.needMembership}</p>
      ) : (
        <p className="mut mt-4">{labels.signIn} <Link href="/login?next=/community" className="btn small">{labels.signInBtn}</Link></p>
      )}

      <div className="mt-4 flex flex-col gap-3">
        {posts.length === 0 ? <p className="mut" data-testid="feed-empty">{labels.empty}</p> : posts.map((p) => (
          <article key={p.id} className="panel p-4" id={`post-${p.id}`} data-testid={`post-${p.id}`}>
            <div className="flex items-center gap-2">
              <strong style={{ fontSize: 14 }}>{p.username ?? 'player'}</strong>
              <span className="mut" style={{ fontSize: 12 }}>{new Date(p.created_at).toLocaleString()}</span>
            </div>
            <p className="mt-2" style={{ whiteSpace: 'pre-wrap' }}>{p.body}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" className={`btn ghost small ${p.my_reaction ? '' : ''}`} data-testid={`react-${p.id}`}
                onClick={() => me ? react(p.id) : undefined} disabled={!me}>
                👍 {p.reactions}
              </button>
              <button type="button" className="btn ghost small" data-testid={`comments-${p.id}`} onClick={() => toggleComments(p.id)}>
                💬 {p.comments}
              </button>
              {me && me.id !== p.user_id ? (
                <button type="button" className="btn ghost small" onClick={() => report(p.id)}>{labels.report}</button>
              ) : null}
            </div>
            {openComments[p.id] ? (
              <div className="mt-3 flex flex-col gap-2 border-t pt-2" style={{ borderColor: 'var(--line)' }}>
                {openComments[p.id].map((c) => (
                  <div key={c.id} style={{ fontSize: 13 }}>
                    <strong>{c.username ?? 'player'}</strong> <span className="mut">· {new Date(c.created_at).toLocaleString()}</span>
                    <div>{c.body}</div>
                  </div>
                ))}
                {me?.canPost ? (
                  <div className="flex gap-2">
                    <input className="input" maxLength={1000} value={commentDrafts[p.id] ?? ''} placeholder={labels.reply}
                      onChange={(e) => setCommentDrafts((s) => ({ ...s, [p.id]: e.target.value }))} aria-label={labels.reply} />
                    <button type="button" className="btn small" onClick={() => submitComment(p.id)}>{labels.replyBtn}</button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </article>
        ))}
      </div>
    </div>
  );
}
