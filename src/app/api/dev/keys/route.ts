import { NextRequest, NextResponse } from 'next/server';
import { requireStudio } from '@/lib/devportal';
import { createApiKey, listApiKeys, revokeApiKey } from '@/lib/devkeys';
import { limits } from '@/lib/rate-limit';

/* API keys: list / create / revoke for the signed-in studio.
   The raw key is returned only once, on creation. */
export const dynamic = 'force-dynamic';

export async function GET() {
  const r = await requireStudio();
  if ('error' in r) return NextResponse.json({ error: r.error }, { status: r.status });
  const keys = await listApiKeys(r.studio.id);
  return NextResponse.json({ keys });
}

export async function POST(req: NextRequest) {
  const r = await requireStudio();
  if ('error' in r) return NextResponse.json({ error: r.error }, { status: r.status });
  if (!(await limits.devWrite(r.user.email))) return NextResponse.json({ error: 'Rate limited.' }, { status: 429 });
  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (name.length < 2) return NextResponse.json({ error: 'Name must be at least 2 characters.' }, { status: 400 });
  const { key, row } = await createApiKey(r.studio.id, name);
  return NextResponse.json({ key, keyRow: row }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const r = await requireStudio();
  if ('error' in r) return NextResponse.json({ error: r.error }, { status: r.status });
  if (!(await limits.devWrite(r.user.email))) return NextResponse.json({ error: 'Rate limited.' }, { status: 429 });
  const id = Number(req.nextUrl.searchParams.get('id'));
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: 'Invalid id.' }, { status: 400 });
  const ok = await revokeApiKey(r.studio.id, id);
  if (!ok) return NextResponse.json({ error: 'Key not found or already revoked.' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
