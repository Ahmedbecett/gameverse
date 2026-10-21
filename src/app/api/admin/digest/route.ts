import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { q, exec } from '@/lib/db';
import { sendDigestTo } from '@/lib/digest';
import { limits } from '@/lib/rate-limit';

/* Owner-triggered weekly run: only users who opted in AND were not sent anything
   in the last 6 days. Every send is logged; counts returned honestly. */
export async function POST() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  if (!(await limits.digestAdmin(admin.id))) return NextResponse.json({ error: 'Slow down.' }, { status: 429 });
  const due = await q<{ id: string }>(
    `SELECT id FROM gameverse.users
      WHERE digest_optin = true AND (digest_last_sent IS NULL OR digest_last_sent < now() - interval '6 days')
      ORDER BY created_at LIMIT 200`
  );
  let sent = 0, failed = 0;
  for (const u of due) {
    const st = await sendDigestTo(u.id);
    if (st === 'accepted') { sent++; await exec(`UPDATE gameverse.users SET digest_last_sent = now() WHERE id = $1`, [u.id]); }
    else failed++;
  }
  const optedIn = await q<{ n: number }>(`SELECT count(*)::int AS n FROM gameverse.users WHERE digest_optin = true`);
  return NextResponse.json({ ok: true, due: due.length, sent, failed, optedIn: optedIn[0]?.n ?? 0 });
}
