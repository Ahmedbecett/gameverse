import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { q, one } from '@/lib/db';
import { acceptRequest, type FriendRequest } from '@/lib/social';

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });
  let body: { fromId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'bad-json' }, { status: 400 });
  }
  const fromId = String(body.fromId ?? '');
  if (!fromId) return NextResponse.json({ error: 'missing-from' }, { status: 400 });

  const pending = await q<FriendRequest>(
    `SELECT from_id AS "fromId", to_id AS "toId",
            EXTRACT(EPOCH FROM created_at) * 1000 AS "createdAt"
       FROM public.friend_requests WHERE to_id = $1`,
    [user.id]
  );
  const friendRows = await q<{ friend_id: string }>(
    `SELECT friend_id FROM public.friendships WHERE user_id = $1`,
    [user.id]
  );

  const result = acceptRequest(pending, new Set(friendRows.map((r) => r.friend_id)), fromId, user.id);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.error === 'not_found' ? 404 : 409 });
  }

  // persist both directions + consume request
  await one(`DELETE FROM public.friend_requests WHERE from_id = $1 AND to_id = $2`, [fromId, user.id]);
  await one(
    `INSERT INTO public.friendships (user_id, friend_id) VALUES ($1, $2), ($2, $1)
     ON CONFLICT DO NOTHING`,
    [user.id, fromId]
  );
  return NextResponse.json({ ok: true });
}
