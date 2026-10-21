import crypto from 'crypto';
import { cookies, headers } from 'next/headers';
import { one, exec } from './db';

export const SESSION_COOKIE = 'gv_session';
const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

export type SessionUser = { id: string; email: string; username: string | null; role: 'user' | 'admin'; avatar: string | null };

export function isAdminEmail(email: string): boolean {
  const admin = (process.env.ADMIN_EMAIL ?? '').toLowerCase().trim();
  return Boolean(admin) && email.toLowerCase().trim() === admin;
}

/* Upserts the authenticated player and returns their row. Role is granted
   server-side only: admin iff the email equals ADMIN_EMAIL. */
export async function upsertUser(email: string, displayName?: string, avatar?: string, phone?: string): Promise<SessionUser> {
  const role = isAdminEmail(email) ? 'admin' : 'user';
  const row = await one<SessionUser>(
    `INSERT INTO gameverse.users (email, username, avatar, role, phone)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (email) DO UPDATE SET
       username = COALESCE(gameverse.users.username, EXCLUDED.username),
       avatar   = COALESCE(EXCLUDED.avatar, gameverse.users.avatar),
       phone    = COALESCE(EXCLUDED.phone, gameverse.users.phone),
       role     = EXCLUDED.role
     RETURNING id, email, username, role, avatar`,
    [email.toLowerCase(), displayName ?? email.split('@')[0], avatar ?? null, role, phone ?? null]
  );
  return row!;
}

export async function createSession(user: SessionUser): Promise<void> {
  const token = crypto.randomBytes(32).toString('hex');
  const h = await headers();
  await exec(
    `INSERT INTO gameverse.sessions (email, user_id, token_hash, expires_at, user_agent, ip)
     VALUES ($1, $2, $3, now() + interval '30 days', $4, $5)`,
    [user.email, user.id, sha(token), (h.get('user-agent') ?? '').slice(0, 200) || null, (h.get('x-forwarded-for') ?? '').split(',')[0].trim().slice(0, 45) || null]
  );
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production',
    path: '/', maxAge: 60 * 60 * 24 * 30
  });
}

export async function currentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = await one<{ email: string; user_id: string; username: string | null; role: 'user' | 'admin'; avatar: string | null; expires_at: string; revoked_at: string | null }>(
    `SELECT s.email, s.user_id, u.username, u.role, u.avatar, s.expires_at, s.revoked_at
       FROM gameverse.sessions s JOIN gameverse.users u ON u.id = s.user_id
      WHERE s.token_hash = $1`,
    [sha(token)]
  );
  if (!row || row.revoked_at || new Date(row.expires_at) < new Date()) return null;
  return { id: row.user_id, email: row.email, username: row.username, role: row.role, avatar: row.avatar };
}

export async function currentAdmin(): Promise<SessionUser | null> {
  const u = await currentUser();
  return u && u.role === 'admin' ? u : null;
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await exec(`UPDATE gameverse.sessions SET revoked_at = now() WHERE token_hash = $1`, [sha(token)]);
  store.delete(SESSION_COOKIE);
}

/* OTP fallback (email code) for the admin gate when the Google popup is unavailable. */
export async function createOtp(email: string): Promise<string> {
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  await exec(
    `INSERT INTO gameverse.otps (email, code_hash, expires_at) VALUES ($1, $2, now() + interval '10 minutes')`,
    [email.toLowerCase(), sha(code)]
  );
  return code;
}
export async function consumeOtp(email: string, code: string): Promise<boolean> {
  const row = await one<{ id: number }>(
    `UPDATE gameverse.otps SET used_at = now()
      WHERE email = $1 AND code_hash = $2 AND used_at IS NULL AND expires_at > now()
      RETURNING id`,
    [email.toLowerCase(), sha(code.trim())]
  );
  return Boolean(row);
}

export function safeNext(v: unknown): string | null {
  const s = String(v ?? '').trim();
  if (!s.startsWith('/') || s.startsWith('//') || s.includes('://') || s.includes('\\')) return null;
  return s;
}
