'use client';
/* G6 — moderation queue: review/dismiss reports (with optional content removal)
   and soft-delete posts directly. All actions go through admin-guarded APIs. */
import { useState } from 'react';

type Report = { id: number; reason: string; status: string; created_at: string; post_id: number | null; post_body: string | null; reporter: string };
type Post = { id: number; body: string; created_at: string; username: string };

export default function CommunityModerationPanel({ reports, posts }: { reports: Report[]; posts: Post[] }) {
  const [repRows, setRepRows] = useState(reports);
  const [postRows, setPostRows] = useState(posts);
  const [msg, setMsg] = useState('');

  async function review(id: number, action: 'reviewed' | 'dismissed', removeContent: boolean) {
    const res = await fetch(`/api/admin/community/reports/${id}/review`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, removeContent }) });
    const j = await res.json();
    setMsg(res.ok ? `report ${id} ${action}` : (j.error ?? 'failed'));
    if (res.ok) {
      setRepRows((rs) => rs.map((r) => (r.id === id ? { ...r, status: action } : r)));
      if (removeContent) setPostRows((ps) => ps.filter((p) => p.id !== repRows.find((r) => r.id === id)?.post_id));
    }
  }

  async function removePost(id: number) {
    if (!window.confirm(`Soft-delete post #${id}? (history preserved)`)) return;
    const res = await fetch(`/api/admin/community/posts/${id}/remove`, { method: 'POST' });
    const j = await res.json().catch(() => ({}));
    setMsg(res.ok ? `post ${id} removed` : (j.error ?? 'failed'));
    if (res.ok) setPostRows((ps) => ps.filter((p) => p.id !== id));
  }

  return (
    <div className="mt-6 flex flex-col gap-8">
      <section>
        <h2 className="font-bold">Reports queue</h2>
        {repRows.length === 0 ? <p className="mut mt-2">—</p> : (
          <ul className="flex flex-col gap-2 mt-2">
            {repRows.map((r) => (
              <li key={r.id} className="panel p-3" data-testid={`report-${r.id}`}>
                <p className="mut" style={{ fontSize: 12 }}>#{r.id} · {r.reason} · by {r.reporter} · <span className={`badge ${r.status === 'pending' ? '' : 'ok'}`}>{r.status}</span></p>
                <p className="mt-1">{r.post_body ? `“${r.post_body.slice(0, 140)}”` : 'post removed'}</p>
                {r.status === 'pending' ? (
                  <p className="mt-2 flex gap-2 flex-wrap">
                    <button className="btn ghost small" onClick={() => review(r.id, 'reviewed', true)}>review + remove</button>
                    <button className="btn ghost small" onClick={() => review(r.id, 'reviewed', false)}>reviewed</button>
                    <button className="btn ghost small" onClick={() => review(r.id, 'dismissed', false)}>dismiss</button>
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h2 className="font-bold">Recent posts</h2>
        <ul className="flex flex-col gap-2 mt-2">
          {postRows.map((p) => (
            <li key={p.id} className="panel p-3 flex items-start justify-between gap-3">
              <span className="mut" style={{ fontSize: 13 }}>@{p.username}: {p.body.slice(0, 160)}</span>
              <button className="btn ghost small" onClick={() => removePost(p.id)}>remove</button>
            </li>
          ))}
          {postRows.length === 0 ? <li className="mut">—</li> : null}
        </ul>
      </section>
      {msg ? <p className="mut" role="status" data-testid="mod-msg">{msg}</p> : null}
    </div>
  );
}
