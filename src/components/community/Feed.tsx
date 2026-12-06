'use client';
/* G3 — community feed. All writes go through server APIs that re-validate
   session + membership benefit; the client only renders server truth. */
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import MemberBadge from '@/components/membership/MemberBadge';

type Post = {
  id: number; body: string; game_id: number | null; created_at: string;
  user_id: string; username: string | null; avatar: string | null;
  author_tier?: string | null;
  game_title?: string | null;
  game_slug?: string | null;
  reactions: number;
  likes?: number;
  loves?: number;
  ggs?: number;
  comments: number;
  my_reaction: string | null;
  am_following?: boolean;
};
type Comment = { id: number; body: string; created_at: string; username: string | null; user_id: string; author_tier?: string | null };

export default function CommunityFeed({ me, games = [], labels }: {
  me: { id: string; username: string | null; canPost: boolean } | null;
  games?: { id: number; title: string }[];
  labels: Record<string, string>;
}) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [draft, setDraft] = useState('');
  const [gameId, setGameId] = useState('');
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
    const r = await fetch('/api/community/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: draft, gameId: gameId ? Number(gameId) : null })
    });
    const j = await r.json();
    setBusy(false);
    if (r.status === 403) { setError(labels.needMembership); return; }
    if (!r.ok) { setError(j?.error ?? 'failed'); return; }
    setDraft('');
    setGameId('');
    load();
  }

  async function react(id: number, kind: 'like' | 'love' | 'gg' = 'like') {
    await fetch(`/api/community/posts/${id}/react`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind })
    });
    load();
  }

  async function toggleFollowUser(targetUserId: string) {
    await fetch('/api/community/follow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: targetUserId })
    });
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
    if (r.ok) {
      setCommentDrafts((s) => ({ ...s, [id]: '' }));
      const c = await fetch(`/api/community/posts/${id}/comments`);
      const j = await c.json();
      setOpenComments((s) => ({ ...s, [id]: j.comments ?? [] }));
      load();
    } else if (r.status === 403) setError(labels.needMembership);
  }

  async function report(id: number) {
    const reason = window.prompt(labels.reportReason ?? 'reason');
    if (!reason || reason.trim().length < 3) return;
    await fetch('/api/community/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ postId: id, reason }) });
  }

  return (
    <div data-testid="community-feed">
      {me?.canPost ? (
        <div className="panel mt-4 p-4">
          <textarea className="input" rows={3} maxLength={2000} placeholder={labels.placeholder} value={draft}
            onChange={(e) => setDraft(e.target.value)} aria-label={labels.placeholder} />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            {games.length > 0 ? (
              <select
                className="input"
                style={{ maxWidth: 260, fontSize: 13 }}
                value={gameId}
                onChange={(e) => setGameId(e.target.value)}
                aria-label={labels.tagGame ?? 'Tag game'}
              >
                <option value="">🎮 {labels.tagGame ?? 'Tag a game (optional)'}</option>
                {games.map((g) => (
                  <option key={g.id} value={String(g.id)}>{g.title}</option>
                ))}
              </select>
            ) : <span />}
            <div className="flex items-center gap-2">
              {error ? <span className="mut" role="alert" style={{ fontSize: 12 }}>{error}</span> : null}
              <button type="button" className="btn" data-testid="post-submit" disabled={busy || !draft.trim()} onClick={submitPost}>{labels.submit}</button>
            </div>
          </div>
        </div>
      ) : me ? (
        <div className="panel mt-4 flex flex-wrap items-center justify-between gap-3 p-4" data-testid="post-gated">
          <p className="mut" style={{ fontSize: 14 }}>{labels.needMembership}</p>
          <Link href="/membership" className="btn small">{labels.upgrade ?? 'Upgrade'}</Link>
        </div>
      ) : (
        <div className="panel mt-4 flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="mut">{labels.signIn}</p>
          <Link href="/login?next=/community" className="btn small">{labels.signInBtn}</Link>
        </div>
      )}

      <div className="mt-4 flex flex-col gap-3">
        {posts.length === 0 ? <p className="mut" data-testid="feed-empty">{labels.empty}</p> : posts.map((p) => (
          <article key={p.id} className="panel p-4" id={`post-${p.id}`} data-testid={`post-${p.id}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {p.username ? (
                  <Link href={`/players/${encodeURIComponent(p.username)}`} className="font-extrabold no-underline" style={{ fontSize: 14, color: 'var(--text)' }}>
                    {p.username}
                  </Link>
                ) : (
                  <strong style={{ fontSize: 14 }}>player</strong>
                )}
                <MemberBadge tier={p.author_tier} />
                {p.game_slug && p.game_title ? (
                  <Link href={`/games/${p.game_slug}`} className="badge no-underline" style={{ color: 'var(--electric)' }}>
                    🎮 {p.game_title}
                  </Link>
                ) : null}
                <span className="mut" style={{ fontSize: 12 }}>{new Date(p.created_at).toLocaleString()}</span>
              </div>
              {me && me.id !== p.user_id ? (
                <button
                  type="button"
                  className="btn ghost small"
                  style={{ fontSize: 11, padding: '4px 10px' }}
                  onClick={() => toggleFollowUser(p.user_id)}
                >
                  {p.am_following ? `✓ ${labels.following ?? 'Following'}` : `+ ${labels.follow ?? 'Follow'}`}
                </button>
              ) : null}
            </div>

            <p className="mt-2" style={{ whiteSpace: 'pre-wrap' }}>{p.body}</p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="btn ghost small"
                style={p.my_reaction === 'like' ? { borderColor: 'var(--electric)', color: 'var(--electric)' } : undefined}
                data-testid={`react-${p.id}`}
                onClick={() => (me ? react(p.id, 'like') : undefined)}
                disabled={!me}
              >
                👍 {p.likes ?? p.reactions}
              </button>
              <button
                type="button"
                className="btn ghost small"
                style={p.my_reaction === 'love' ? { borderColor: '#f472b6', color: '#f472b6' } : undefined}
                onClick={() => (me ? react(p.id, 'love') : undefined)}
                disabled={!me}
              >
                ❤️ {p.loves ?? 0}
              </button>
              <button
                type="button"
                className="btn ghost small"
                style={p.my_reaction === 'gg' ? { borderColor: 'var(--green)', color: 'var(--green)' } : undefined}
                onClick={() => (me ? react(p.id, 'gg') : undefined)}
                disabled={!me}
              >
                🎮 GG {p.ggs ?? 0}
              </button>
              <button type="button" className="btn ghost small" data-testid={`comments-${p.id}`} onClick={() => toggleComments(p.id)}>
                💬 {p.comments}
              </button>
              {me && me.id !== p.user_id ? (
                <button type="button" className="btn ghost small" onClick={() => report(p.id)}>{labels.report}</button>
              ) : null}
            </div>

            {openComments[p.id] ? (
              <div className="mt-3 flex flex-col gap-2 border-t pt-3" style={{ borderColor: 'var(--line)' }}>
                {openComments[p.id].map((c) => (
                  <div key={c.id} style={{ fontSize: 13 }}>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {c.username ? (
                        <Link href={`/players/${encodeURIComponent(c.username)}`} className="font-bold no-underline" style={{ color: 'var(--text)' }}>
                          {c.username}
                        </Link>
                      ) : (
                        <strong>player</strong>
                      )}
                      <MemberBadge tier={c.author_tier} />
                      <span className="mut" style={{ fontSize: 11.5 }}>· {new Date(c.created_at).toLocaleString()}</span>
                    </div>
                    <div className="mt-0.5">{c.body}</div>
                  </div>
                ))}
                {me?.canPost ? (
                  <div className="mt-1 flex gap-2">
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
