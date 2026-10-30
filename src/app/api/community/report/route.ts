import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { reportContent } from '@/lib/community';
import { rateLimit } from '@/lib/db';

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });
  if (!(await rateLimit(`report:${user.id}`, 10, 3600))) return NextResponse.json({ error: 'rate-limited' }, { status: 429 });
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'bad-json' }, { status: 400 }); }
  try {
    await reportContent(user, { postId: body?.postId ? Number(body.postId) : undefined, commentId: body?.commentId ? Number(body.commentId) : undefined }, String(body?.reason ?? ''));
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'failed';
    if (msg === 'bad-reason') return NextResponse.json({ error: msg }, { status: 400 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
