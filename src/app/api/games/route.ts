import { NextRequest, NextResponse } from 'next/server';
import { listGames } from '@/lib/games';

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const games = await listGames({
    q: sp.get('q') ?? undefined,
    category: sp.get('category') ?? undefined,
    platform: sp.get('platform') ?? undefined,
    sort: sp.get('sort') ?? undefined,
    type: sp.get('type') ?? undefined,
    original: sp.get('original') === '1',
    limit: Number(sp.get('limit') ?? 24)
  });
  return NextResponse.json({ games }, { headers: { 'Cache-Control': 'public, max-age=60' } });
}
