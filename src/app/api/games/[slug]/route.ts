import { NextResponse } from 'next/server';
import { getGame } from '@/lib/games';

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = await getGame(slug);
  if (!g || g.status !== 'published') return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  return NextResponse.json({ game: g }, { headers: { 'Cache-Control': 'public, max-age=60' } });
}
