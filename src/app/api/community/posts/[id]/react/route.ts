import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { toggleReaction } from '@/lib/community';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });
  const { id } = await ctx.params;
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'bad-json' }, { status: 400 }); }
  try {
    const result = await toggleReaction(user, Number(id), String(body?.kind ?? 'like'));
    return NextResponse.json({ result });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'failed';
    if (msg === 'bad-kind') return NextResponse.json({ error: msg }, { status: 400 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
