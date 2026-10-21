import { NextResponse } from 'next/server';
import { currentUser, destroySession } from '@/lib/auth';
import { q, exec } from '@/lib/db';
import { userAchievements } from '@/lib/achievements';

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ user: null });
  const [favorites, achievements] = await Promise.all([
    q<{ id: number; game_id: number }>(`SELECT id, game_id FROM gameverse.favorites WHERE user_id = $1`, [user.id]),
    userAchievements(user.id)
  ]);
  return NextResponse.json({ user: { id: user.id, email: user.email, username: user.username, role: user.role }, favorites, achievements });
}

/* GDPR-style self-service deletion: cascades favorites/reviews/sessions/downloads/
   studios/achievements, then the user row. Admins are protected from accidental
   self-deletion (the platform must always keep its administrator). */
export async function DELETE() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  if (user.role === 'admin') {
    return NextResponse.json({ error: 'Admin accounts cannot be self-deleted here — contact support to close an admin account safely.' }, { status: 409 });
  }
  await exec(`DELETE FROM gameverse.users WHERE id = $1`, [user.id]);
  await destroySession();
  return NextResponse.json({ ok: true });
}
