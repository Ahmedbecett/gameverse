import { NextRequest, NextResponse } from 'next/server';
import { requireStudio } from '@/lib/devportal';
import { createWebhook, listWebhooks, deleteWebhook } from '@/lib/devkeys';
import { limits } from '@/lib/rate-limit';

/* Webhook subscriptions: list / create / delete for the signed-in studio.
   The signing secret is returned only once, on creation. */
export const dynamic = 'force-dynamic';

const KNOWN_EVENTS = ['submission.updated', 'submission.published', 'submission.removed'];

export async function GET() {
  const r = await requireStudio();
  if ('error' in r) return NextResponse.json({ error: r.error }, { status: r.status });
  const webhooks = await listWebhooks(r.studio.id);
  return NextResponse.json({ webhooks });
}

export async function POST(req: NextRequest) {
  const r = await requireStudio();
  if ('error' in r) return NextResponse.json({ error: r.error }, { status: r.status });
  if (!(await limits.devWrite(r.user.email))) return NextResponse.json({ error: 'Rate limited.' }, { status: 429 });
  const body = await req.json().catch(() => ({}));
  const url = typeof body.url === 'string' ? body.url.trim() : '';
  if (!/^https?:\/\/[^\s]+$/i.test(url) || url.length > 500) {
    return NextResponse.json({ error: 'Enter a valid http(s) endpoint URL.' }, { status: 400 });
  }
  const events = Array.isArray(body.events) ? body.events.filter((e: unknown) => KNOWN_EVENTS.includes(e as string)) : [];
  const { secret, row } = await createWebhook(r.studio.id, url, events);
  return NextResponse.json({ webhook: row, secret }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const r = await requireStudio();
  if ('error' in r) return NextResponse.json({ error: r.error }, { status: r.status });
  if (!(await limits.devWrite(r.user.email))) return NextResponse.json({ error: 'Rate limited.' }, { status: 429 });
  const id = Number(req.nextUrl.searchParams.get('id'));
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: 'Invalid id.' }, { status: 400 });
  const ok = await deleteWebhook(r.studio.id, id);
  if (!ok) return NextResponse.json({ error: 'Webhook not found.' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
