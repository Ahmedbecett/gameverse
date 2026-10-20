import { NextResponse } from 'next/server';
import { currentUser, destroySession } from '@/lib/auth';
import { q, exec } from '@/lib/db';

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ user: null });
  const favorites = await q<{ id: number; game_id: number }>(`SELECT id, game_id FROM gameverse.favorites WHERE user_id = $1`, [user.id]);
  return NextResponse.json({ user: { id: user.id, email: user.email, username: user.username, role: user.role }, favorites });
}

/* GDPR-style self-service deletion: cascades favorites/reviews/sessions/downloads, then the user row. */
export async function DELETE() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  await exec(`DELETE FROM gameverse.users WHERE id = $1`, [user.id]);
  await destroySession();
  return NextResponse.json({ ok: true });
}
