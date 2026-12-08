import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { q, one } from '@/lib/db';
import {
  sanitizeMessage, conversationOf, unreadCount,
  type DirectMessage
} from '@/lib/social';

/* Direct messages: GET conversation, POST send, PATCH mark-read. */

export async function GET(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });
  const url = new URL(req.url);
  const withId = url.searchParams.get('with');
  if (!withId) return NextResponse.json({ error: 'missing-with' }, { status: 400 });

  const rows = await q<DirectMessage>(
    `SELECT id::text, from_id AS "fromId", to_id AS "toId", body,
            EXTRACT(EPOCH FROM created_at) * 1000 AS at,
            CASE WHEN read_at IS NULL THEN NULL
                 ELSE EXTRACT(EPOCH FROM read_at) * 1000 END AS "readAt"
       FROM public.direct_messages
      WHERE (from_id = $1 AND to_id = $2) OR (from_id = $2 AND to_id = $1)
      ORDER BY created_at ASC LIMIT 200`,
    [user.id, withId]
  );
  const conv = conversationOf(rows, user.id, withId);
  return NextResponse.json({ messages: conv, unread: unreadCount(conv, user.id, withId) });
}

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });
  let body: { toId?: string; body?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'bad-json' }, { status: 400 });
  }
  const toId = String(body.toId ?? '');
  const text = sanitizeMessage(body.body);
  if (!toId || !text) {
    return NextResponse.json({ error: !text ? 'bad-message' : 'missing-to' }, { status: 400 });
  }
  // must be friends
  const friend = await one(
    `SELECT 1 FROM public.friendships WHERE user_id = $1 AND friend_id = $2`,
    [user.id, toId]
  );
  if (!friend) return NextResponse.json({ error: 'not-friends' }, { status: 403 });

  const row = await one<{ id: string }>(
    `INSERT INTO public.direct_messages (from_id, to_id, body) VALUES ($1, $2, $3)
     RETURNING id::text`,
    [user.id, toId, text]
  );
  return NextResponse.json({ ok: true, id: row?.id });
}

export async function PATCH(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });
  let body: { withId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'bad-json' }, { status: 400 });
  }
  const withId = String(body.withId ?? '');
  if (!withId) return NextResponse.json({ error: 'missing-with' }, { status: 400 });
  await one(
    `UPDATE public.direct_messages SET read_at = now()
      WHERE from_id = $1 AND to_id = $2 AND read_at IS NULL`,
    [withId, user.id]
  );
  return NextResponse.json({ ok: true });
}
