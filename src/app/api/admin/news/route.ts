import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { listNews, createNews, validateNewsPayload } from '@/lib/devstats';

export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'admin-required' }, { status: 403 });
  return NextResponse.json({ news: await listNews(100) });
}

export async function POST(req: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'admin-required' }, { status: 403 });
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'bad-json' }, { status: 400 }); }
  const bad = validateNewsPayload(body);
  if (bad) return NextResponse.json({ error: bad }, { status: 400 });
  const row = await createNews(body);
  return NextResponse.json({ news: row }, { status: 201 });
}
