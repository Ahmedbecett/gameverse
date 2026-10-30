import { NextResponse } from 'next/server';
import { requireStudio, getSubmission } from '@/lib/devportal';
import { saveDevAsset, listDevAssets } from '@/lib/devstats';
import { rateLimit } from '@/lib/db';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireStudio();
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { id } = await ctx.params;
  const sub = await getSubmission(Number(id));
  if (!sub || sub.studio_id !== auth.studio.id) return NextResponse.json({ error: 'not-found' }, { status: 404 });
  return NextResponse.json({ assets: await listDevAssets(sub.id) });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireStudio();
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!(await rateLimit(`asset:${auth.user.id}`, 20, 3600))) return NextResponse.json({ error: 'rate-limited' }, { status: 429 });
  const { id } = await ctx.params;
  const sub = await getSubmission(Number(id));
  if (!sub || sub.studio_id !== auth.studio.id) return NextResponse.json({ error: 'not-found' }, { status: 404 });
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'bad-json' }, { status: 400 }); }
  try {
    const asset = await saveDevAsset(sub.id, String(body?.kind ?? ''), String(body?.mime ?? ''), String(body?.base64 ?? ''));
    return NextResponse.json({ asset }, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'failed';
    if (['bad-kind', 'bad-mime', 'bad-size', 'magic-mismatch'].includes(msg)) return NextResponse.json({ error: msg }, { status: 400 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
