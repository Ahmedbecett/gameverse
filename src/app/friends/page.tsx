'use client';

/* Friends hub — requests, list, presence, DM entry point. */
import { useCallback, useEffect, useState } from 'react';

type Friend = { id: string; name: string; online: boolean; state?: string; gameSlug?: string | null };
type Request = { fromId: string; from_name?: string | null; createdAt: number };

export default function FriendsPage() {
  const [friends, setFriends] = useState<Friend[]>([]);
  const [requests, setRequests] = useState<Request[]>([]);
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/friends');
      if (res.status === 401) {
        setStatus('Sign in to manage friends.');
        setLoading(false);
        return;
      }
      if (!res.ok) throw new Error('load-failed');
      const data = await res.json();
      setFriends(data.friends ?? []);
      setRequests(data.requests ?? []);
      setStatus('');
    } catch {
      setStatus('Could not load friends — retry below.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const addFriend = async () => {
    const value = draft.trim();
    if (!value) return;
    setStatus('Sending request…');
    try {
      const res = await fetch('/api/friends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          value.startsWith('gv_') || value.includes('@')
            ? { userId: value }
            : { username: value }
        )
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(
          data.error === 'already_pending'
            ? 'Request already pending.'
            : data.error === 'already_friends'
            ? 'You are already friends.'
            : data.error === 'self'
            ? 'You cannot add yourself.'
            : data.error === 'blocked'
            ? 'That player cannot be added.'
            : data.error === 'pending_limit'
            ? 'Too many pending requests.'
            : 'User not found.'
        );
        return;
      }
      setStatus('Request sent ✓');
      setDraft('');
    } catch {
      setStatus('Network error.');
    }
  };

  const accept = async (fromId: string) => {
    try {
      const res = await fetch('/api/friends/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fromId })
      });
      if (res.ok) {
        setStatus('Friend added ✓');
        load();
      } else {
        setStatus('Could not accept request.');
      }
    } catch {
      setStatus('Network error.');
    }
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-3xl font-extrabold">Friends</h1>
      <p className="mut mt-2">
        Connect with players, see who is online, and open direct messages.
      </p>

      <div className="panel mt-6 p-4">
        <label className="text-sm font-bold" htmlFor="friend-input">
          Add by username
        </label>
        <div className="mt-2 flex gap-2">
          <input
            id="friend-input"
            className="input flex-1"
            placeholder="player name…"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addFriend()}
          />
          <button className="btn" onClick={addFriend} type="button">
            Add
          </button>
        </div>
        {status ? <p className="mut tiny mt-2">{status}</p> : null}
      </div>

      {requests.length > 0 && (
        <section className="panel mt-4 p-4">
          <h2 className="font-bold">Incoming requests</h2>
          <ul className="mt-2 space-y-2">
            {requests.map((r) => (
              <li key={r.fromId} className="flex items-center justify-between gap-2">
                <span>{r.from_name ?? 'Player'}</span>
                <button className="btn" type="button" onClick={() => accept(r.fromId)}>
                  Accept
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="panel mt-4 p-4">
        <h2 className="font-bold">
          Your friends {friends.length > 0 ? `(${friends.length})` : ''}
        </h2>
        {loading ? (
          <p className="mut tiny mt-2">Loading…</p>
        ) : friends.length === 0 ? (
          <p className="mut tiny mt-2">
            No friends yet — add someone above. Mutual suggestions appear as your
            network grows.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-[var(--border)]">
            {friends.map((f) => (
              <li key={f.id} className="flex items-center gap-3 py-2">
                <span
                  aria-hidden
                  className={`inline-block h-2.5 w-2.5 rounded-full ${
                    f.online ? 'bg-emerald-400' : 'bg-slate-500'
                  }`}
                />
                <span className="flex-1">{f.name}</span>
                <span className="mut tiny">
                  {f.state === 'in-game' && f.gameSlug
                    ? `playing ${f.gameSlug}`
                    : f.online
                    ? 'online'
                    : 'offline'}
                </span>
                <a className="btn ghost" href={`/messages/${f.id}`}>
                  Message
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
