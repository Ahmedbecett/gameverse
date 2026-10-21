import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { cookies } from 'next/headers';
import crypto from 'crypto';

/* List MY active login sessions (device hint + approximate IP + age), flagging the
   one carrying the current cookie. Never lists other users' sessions, never tokens. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  const token = (await cookies()).get('gv_session')?.value ?? '';
  const cur = crypto.createHash('sha256').update(token).digest('hex');
  const rows = await q<{ id: number; created_at: string; expires_at: string; user_agent: string | null; ip: string | null; token_hash: string }>(
    `SELECT id, created_at, expires_at, user_agent, ip, token_hash FROM gameverse.sessions
      WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > now()
      ORDER BY created_at DESC LIMIT 50`, [user.id]
  );
  return NextResponse.json({ sessions: rows.map((r) => ({ id: r.id, createdAt: r.created_at, expiresAt: r.expires_at, device: r.user_agent, ip: r.ip, current: r.token_hash === cur })) });
}
