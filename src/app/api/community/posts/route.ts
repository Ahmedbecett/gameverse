import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { feed, createPost } from '@/lib/community';
import { rateLimit } from '@/lib/db';

export async function GET(req: Request) {
  const user = await currentUser();
  const url = new URL(req.url);
  const before = url.searchParams.get('before') || undefined;
  const posts = await feed(30, before, user);
  return NextResponse.json({ posts });
}

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });
  if (!(await rateLimit(`post:${user.id}`, 30, 3600))) return NextResponse.json({ error: 'rate-limited' }, { status: 429 });
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'bad-json' }, { status: 400 }); }
  try {
    const post = await createPost(user, String(body?.body ?? ''), body?.gameId ? Number(body.gameId) : null);
    return NextResponse.json({ post }, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'failed';
    if (msg === 'benefit-required') return NextResponse.json({ error: msg }, { status: 403 });
    if (msg === 'empty-post') return NextResponse.json({ error: msg }, { status: 400 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
