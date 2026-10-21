import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { one } from '@/lib/db';
import { limits } from '@/lib/rate-limit';
import { reviewSchema } from '@/lib/validation';
import { award } from '@/lib/achievements';

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for') ?? 'local';
  if (!(await limits.review(ip))) return NextResponse.json({ error: 'Too many reviews.' }, { status: 429 });
  const parsed = reviewSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
  const game = await one<{ id: number }>(`SELECT id FROM gameverse.games WHERE id = $1 AND status = 'published'`, [parsed.data.gameId]);
  if (!game) return NextResponse.json({ error: 'Game not found.' }, { status: 404 });
  const row = await one<{ id: number }>(
    `INSERT INTO gameverse.reviews (user_id, game_id, rating, comment) VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, game_id) DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment
     RETURNING id`,
    [user.id, parsed.data.gameId, parsed.data.rating, parsed.data.comment ?? '']
  );
  await award(user.id, 'critic');
  return NextResponse.json({ ok: true, id: row?.id });
}
