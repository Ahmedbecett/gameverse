import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { commentsFor, createComment } from '@/lib/community';
import { rateLimit } from '@/lib/db';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const comments = await commentsFor(Number(id));
  return NextResponse.json({ comments });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });
  if (!(await rateLimit(`comment:${user.id}`, 60, 3600))) return NextResponse.json({ error: 'rate-limited' }, { status: 429 });
  const { id } = await ctx.params;
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'bad-json' }, { status: 400 }); }
  try {
    await createComment(user, Number(id), String(body?.body ?? ''));
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'failed';
    if (msg === 'benefit-required') return NextResponse.json({ error: msg }, { status: 403 });
    if (msg === 'empty-comment') return NextResponse.json({ error: msg }, { status: 400 });
    if (msg === 'post-not-found') return NextResponse.json({ error: msg }, { status: 404 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
