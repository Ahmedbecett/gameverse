import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { q } from '@/lib/db';
import { runWeeklyDigest } from '@/lib/digest';
import { limits } from '@/lib/rate-limit';

/* Admin-triggered weekly run: only users who opted in AND were not sent anything
   in the last 6 days. Every send is logged; counts returned honestly. */
export async function POST() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  if (!(await limits.digestAdmin(admin.id))) return NextResponse.json({ error: 'Slow down.' }, { status: 429 });
  const r = await runWeeklyDigest();
  return NextResponse.json({ ok: true, ...r });
}
