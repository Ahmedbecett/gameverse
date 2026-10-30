import { NextResponse } from 'next/server';
import { requireStudio, listStudioSubmissions } from '@/lib/devportal';
import { studioStats } from '@/lib/devstats';

/* Real numbers only: submission states, real play sessions on published games, event count. */
export async function GET() {
  const ctx = await requireStudio();
  if ('error' in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  const [stats, subs] = await Promise.all([studioStats(ctx.studio.id), listStudioSubmissions(ctx.studio.id)]);
  return NextResponse.json({ stats, submissions: subs.map((s) => ({ id: s.id, title: s.title, status: s.status, version: s.version, published_slug: s.published_slug ?? null, updated_at: s.updated_at })) });
}
