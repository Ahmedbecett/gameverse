import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { exec, one } from '@/lib/db';
import { cookies } from 'next/headers';
import crypto from 'crypto';

/* Revoke every active session of mine EXCEPT the one carrying this request's cookie
   ("sign out everywhere else"). The current device stays signed in. */
export async function POST() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  const token = (await cookies()).get('gv_session')?.value ?? '';
  const cur = crypto.createHash('sha256').update(token).digest('hex');
  const cnt = await one<{ n: number }>(
    `SELECT count(*)::int AS n FROM gameverse.sessions WHERE user_id = $1 AND revoked_at IS NULL AND token_hash <> $2`, [user.id, cur]
  );
  await exec(
    `UPDATE gameverse.sessions SET revoked_at = now()
      WHERE user_id = $1 AND revoked_at IS NULL AND token_hash <> $2`, [user.id, cur]
  );
  return NextResponse.json({ ok: true, revoked: cnt?.n ?? 0 });
}
