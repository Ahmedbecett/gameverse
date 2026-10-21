import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { one } from '@/lib/db';
import { favoriteSchema } from '@/lib/validation';
import { evaluateAfterFavorite } from '@/lib/achievements';

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const parsed = favoriteSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
  const row = await one<{ id: number }>(
    `INSERT INTO gameverse.favorites (user_id, game_id) VALUES ($1, $2)
     ON CONFLICT (user_id, game_id) DO UPDATE SET user_id = EXCLUDED.user_id RETURNING id`,
    [user.id, parsed.data.gameId]
  );
  await evaluateAfterFavorite(user.id);
  return NextResponse.json({ ok: true, id: row?.id });
}
