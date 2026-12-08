import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { q, one } from '@/lib/db';
import { sendRequest, type FriendRequest } from '@/lib/social';

/* Friends API: list + send. Accept lives at /api/friends/accept. */

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });

  const friends = await q<{ id: string; username: string | null; state: string; game_slug: string | null }>(
    `SELECT u.id, u.username,
            COALESCE(p.state, 'offline') AS state,
            p.game_slug
       FROM public.friendships f
       JOIN gameverse.users u ON u.id = f.friend_id
       LEFT JOIN public.user_presence p ON p.user_id = f.friend_id
      WHERE f.user_id = $1
      ORDER BY u.username`,
    [user.id]
  );
  const requests = await q<FriendRequest & { from_name: string | null }>(
    `SELECT r.from_id AS "fromId", r.to_id AS "toId",
            EXTRACT(EPOCH FROM r.created_at) * 1000 AS "createdAt",
            u.username AS from_name
       FROM public.friend_requests r
       JOIN gameverse.users u ON u.id = r.from_id
      WHERE r.to_id = $1
      ORDER BY r.created_at DESC LIMIT 50`,
    [user.id]
  );
  return NextResponse.json({
    friends: friends.map((f) => ({
      id: f.id,
      name: f.username ?? 'Player',
      online: f.state !== 'offline',
      state: f.state,
      gameSlug: f.game_slug
    })),
    requests
  });
}

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });
  let body: { userId?: string; username?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'bad-json' }, { status: 400 });
  }

  let targetId = String(body.userId ?? '');
  if (!targetId && body.username) {
    const row = await one<{ id: string }>(
      `SELECT id FROM gameverse.users WHERE lower(username) = lower($1) LIMIT 1`,
      [body.username]
    );
    targetId = row?.id ?? '';
  }
  if (!targetId) return NextResponse.json({ error: 'user-not-found' }, { status: 404 });

  const existing = await q<FriendRequest>(
    `SELECT from_id AS "fromId", to_id AS "toId",
            EXTRACT(EPOCH FROM created_at) * 1000 AS "createdAt"
       FROM public.friend_requests`,
    []
  );
  const friendRows = await q<{ friend_id: string }>(
    `SELECT friend_id FROM public.friendships WHERE user_id = $1`,
    [user.id]
  );
  const blocked = new Set<string>(); // blocklist table can extend this later

  const result = sendRequest(
    existing,
    new Set(friendRows.map((r) => r.friend_id)),
    blocked,
    user.id,
    targetId
  );
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  await one(
    `INSERT INTO public.friend_requests (from_id, to_id) VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [user.id, targetId]
  );
  return NextResponse.json({ ok: true });
}
