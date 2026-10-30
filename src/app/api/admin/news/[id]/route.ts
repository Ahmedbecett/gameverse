import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { updateNews, deleteNews, validateNewsPayload } from '@/lib/devstats';

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'admin-required' }, { status: 403 });
  const { id } = await ctx.params;
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'bad-json' }, { status: 400 }); }
  const bad = validateNewsPayload(body);
  if (bad) return NextResponse.json({ error: bad }, { status: 400 });
  const row = await updateNews(Number(id), body);
  if (!row) return NextResponse.json({ error: 'not-found' }, { status: 404 });
  return NextResponse.json({ news: row });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'admin-required' }, { status: 403 });
  const { id } = await ctx.params;
  await deleteNews(Number(id));
  return NextResponse.json({ ok: true });
}
