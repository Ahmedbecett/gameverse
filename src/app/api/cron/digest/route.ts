import { NextRequest, NextResponse } from 'next/server';
import { runWeeklyDigest } from '@/lib/digest';

/* Vercel Cron entry (vercel.json: Mondays 09:00 UTC). Security: Vercel calls cron
   paths with `Authorization: Bearer $CRON_SECRET`; anything else is rejected, so the
   endpoint cannot be abused as a mail bomb. Same honest logging as the owner run. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization') ?? '';
  if (!secret || auth !== `Bearer ${secret}`) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const r = await runWeeklyDigest();
  return NextResponse.json({ ok: true, source: 'cron', ...r });
}
