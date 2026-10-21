import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';

/* R101-C1: public leaderboards from real recorded play sessions only. */
export const dynamic = 'force-dynamic';

type Row = { username: string | null; score: number; completed_at: string };

export async function GET(req: NextRequest) {
  const slug = new URL(req.url).searchParams.get('slug') ?? '';
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return NextResponse.json({ error: 'Invalid slug.' }, { status: 400 });
  const base = `SELECT u.username, p.score, p.completed_at::text
       FROM gameverse.play_sessions p
       JOIN gameverse.games g ON g.id = p.game_id
       LEFT JOIN gameverse.users u ON u.id = p.user_id
       WHERE g.slug = $1 AND p.score IS NOT NULL`;
  const [weekly, allTime] = await Promise.all([
    q<Row>(`${base} AND p.completed_at > now() - interval '7 days' ORDER BY p.score DESC, p.completed_at ASC LIMIT 20`, [slug]),
    q<Row>(`${base} ORDER BY p.score DESC, p.completed_at ASC LIMIT 20`, [slug])
  ]);
  return NextResponse.json({ slug, weekly, allTime });
}
