import { NextRequest, NextResponse } from 'next/server';
import { currentUser, destroySession } from '@/lib/auth';
import { q, exec, one } from '@/lib/db';
import { userAchievements } from '@/lib/achievements';
import { z } from 'zod';

const patchSchema = z.object({
  profilePublic: z.boolean().optional(),
  digestOptIn: z.boolean().optional(),
  username: z.string().trim().min(2).max(30).regex(/^[a-zA-Z0-9_.-]+$/).optional()
});

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ user: null });
  const [favorites, achievements, row] = await Promise.all([
    q<{ id: number; game_id: number }>(`SELECT id, game_id FROM gameverse.favorites WHERE user_id = $1`, [user.id]),
    userAchievements(user.id),
    one<{ profile_public: boolean; digest_optin: boolean }>(`SELECT profile_public, digest_optin FROM gameverse.users WHERE id = $1`, [user.id])
  ]);
  return NextResponse.json({ user: { id: user.id, email: user.email, username: user.username, role: user.role, profilePublic: row?.profile_public ?? true, digestOptIn: row?.digest_optin ?? false }, favorites, achievements });
}

/* Privacy settings: public-profile switch and display-name change (checked for
   collisions so /players/<name> stays unambiguous). */
export async function PATCH(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  const parsed = patchSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
  const d = parsed.data;
  if (d.username) {
    const clash = await one<{ id: string }>(`SELECT id FROM gameverse.users WHERE lower(username) = lower($1) AND id <> $2`, [d.username, user.id]);
    if (clash) return NextResponse.json({ error: 'That display name is taken.' }, { status: 409 });
  }
  await exec(
    `UPDATE gameverse.users SET profile_public = COALESCE($1, profile_public), username = COALESCE($2, username), digest_optin = COALESCE($3, digest_optin) WHERE id = $4`,
    [d.profilePublic ?? null, d.username ?? null, d.digestOptIn ?? null, user.id]
  );
  return NextResponse.json({ ok: true });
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
