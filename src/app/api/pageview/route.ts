import { NextRequest, NextResponse } from 'next/server';
import { exec } from '@/lib/db';
import { limits } from '@/lib/rate-limit';

/* Self-hosted lite analytics (R101-A4): one row per real pageview, visitor country
   from the Vercel edge header. No third-party tracker, no sampling, no fake data. */
export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') ?? 'local';
  if (!(await limits.pageview(ip))) return NextResponse.json({ ok: true }, { status: 202 });
  const body = (await req.json().catch(() => ({}))) as { path?: unknown };
  const path = String(body.path ?? '');
  if (!path.startsWith('/') || path.length > 200) return NextResponse.json({ error: 'Invalid path.' }, { status: 400 });
  const country = (req.headers.get('x-vercel-ip-country') ?? '').slice(0, 2).toUpperCase() || null;
  await exec('INSERT INTO gameverse.pageviews (path, country) VALUES ($1, $2)', [path, country]);
  return NextResponse.json({ ok: true });
}
