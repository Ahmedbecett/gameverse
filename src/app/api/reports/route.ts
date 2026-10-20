import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { one, exec } from '@/lib/db';
import { limits } from '@/lib/rate-limit';
import { reportSchema } from '@/lib/validation';

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for') ?? 'local';
  if (!(await limits.report(ip))) return NextResponse.json({ error: 'Too many reports.' }, { status: 429 });
  const parsed = reportSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
  const game = await one<{ id: number }>(`SELECT id FROM gameverse.games WHERE id = $1`, [parsed.data.gameId]);
  if (!game) return NextResponse.json({ error: 'Game not found.' }, { status: 404 });
  await exec(`INSERT INTO gameverse.reports (user_id, game_id, reason) VALUES ($1, $2, $3)`, [user.id, parsed.data.gameId, parsed.data.reason]);
  return NextResponse.json({ ok: true });
}
