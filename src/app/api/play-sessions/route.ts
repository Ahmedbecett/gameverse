import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { one, exec } from '@/lib/db';
import { limits } from '@/lib/rate-limit';
import { playSessionSchema } from '@/lib/validation';
import { evaluateAfterPlay } from '@/lib/achievements';

/* Records a completed play session with the client-reported score and duration.
   Guests are counted too (user_id null) — these numbers feed the public "most played" lists. */
export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') ?? 'local';
  if (!(await limits.playSession(ip))) return NextResponse.json({ error: 'Too many sessions.' }, { status: 429 });
  const parsed = playSessionSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
  const user = await currentUser();
  const game = await one<{ id: number }>(`SELECT id FROM gameverse.games WHERE slug = $1 AND status = 'published'`, [parsed.data.slug]);
  if (!game) return NextResponse.json({ error: 'Game not found.' }, { status: 404 });
  const d = parsed.data;
  const row = await one<{ id: number }>(
    `INSERT INTO gameverse.play_sessions (user_id, game_id, score, duration_sec, started_at, completed_at)
     VALUES ($1, $2, $3, $4, now() - make_interval(secs => $5), now()) RETURNING id`,
    [user?.id ?? null, game.id, d.score ?? null, d.durationSec ?? null, d.durationSec ?? 1]
  );
  const awarded = user?.id ? await evaluateAfterPlay(user.id, d.score ?? null) : [];
  return NextResponse.json({ ok: true, id: row?.id, awarded });
}
