import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { exec } from '@/lib/db';
import { z } from 'zod';

/* Soft-revoke ONE of my sessions (revoked_at stamp; the cookie stops working on its
   next check). Ownership-checked so nobody can revoke another user's session. */
export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  const parsed = z.object({ id: z.number().int().positive() }).safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
  await exec(`UPDATE gameverse.sessions SET revoked_at = now() WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL`, [parsed.data.id, user.id]);
  return NextResponse.json({ ok: true });
}
