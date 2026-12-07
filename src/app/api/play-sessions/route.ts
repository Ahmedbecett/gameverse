import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { one, exec } from '@/lib/db';
import { limits } from '@/lib/rate-limit';
import { playSessionSchema } from '@/lib/validation';
import { evaluateAfterPlay } from '@/lib/achievements';

/* Scores and duration are client-reported, not server-verified. */
export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for') ?? 'local';
  if (!(await limits.playSession(ip))) return NextResponse.json({ error: 'Too many sessions.' }, { status: 429 });
  const parsed = playSessionSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
  const game = await one<{ id: number }>(`SELECT id FROM gameverse.games WHERE slug = $1 AND status = 'published' AND game_type IN ('play', 'both')`, [parsed.data.slug]);
  if (!game) return NextResponse.json({ error: 'Game not found.' }, { status: 404 });
  const d = parsed.data;
  const row = await one<{ id: number }>(
    `INSERT INTO gameverse.play_sessions (user_id, game_id, score, duration_sec, started_at, completed_at)
     VALUES ($1, $2, $3, $4, now() - make_interval(secs => $5), now()) RETURNING id`,
    [user.id, game.id, d.score ?? null, d.durationSec ?? null, d.durationSec ?? 1]
  );
  const awarded = await evaluateAfterPlay(user.id, d.score ?? null);
  return NextResponse.json({ ok: true, id: row?.id, awarded });
}
