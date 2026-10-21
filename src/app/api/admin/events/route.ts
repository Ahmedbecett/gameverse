import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { q } from '@/lib/db';

/* Real system events: review actions, upload rejections, publish errors,
   partnership activity. No synthetic monitoring data. */
export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  const events = await q(`SELECT id, kind, detail, created_at FROM gameverse.system_events ORDER BY id DESC LIMIT 100`);
  return NextResponse.json({ events });
}
