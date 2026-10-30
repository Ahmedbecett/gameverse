import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { toggleFollow } from '@/lib/community';

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'bad-json' }, { status: 400 }); }
  try {
    const result = await toggleFollow(user, String(body?.userId ?? ''));
    return NextResponse.json({ result });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'failed';
    if (msg === 'self-follow' || msg === 'user-not-found') return NextResponse.json({ error: msg }, { status: 400 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
