import { NextRequest, NextResponse } from 'next/server';
import { requireStudio, listStudioSubmissions, logSubmissionEvent } from '@/lib/devportal';
import { limits } from '@/lib/rate-limit';
import { one } from '@/lib/db';
import { submissionCreateSchema } from '@/lib/validation';

export async function GET() {
  const ctx = await requireStudio();
  if ('error' in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  const subs = await listStudioSubmissions(ctx.studio.id);
  return NextResponse.json({ studio: ctx.studio, submissions: subs });
}

export async function POST(req: NextRequest) {
  const ctx = await requireStudio();
  if ('error' in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  if (!(await limits.devWrite(ctx.user.email))) return NextResponse.json({ error: 'Too many submissions — try again later.' }, { status: 429 });
  const parsed = submissionCreateSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Title, description (10+ chars) and an ownership declaration (10+ chars) are required.' }, { status: 400 });
  }
  const d = parsed.data;
  if (!d.playUrl && d.playUrl !== '') { /* optional */ }
  let categoryId: number | null = null;
  if (d.categorySlug) {
    const cat = await one<{ id: number }>(`SELECT id FROM gameverse.categories WHERE slug = $1`, [d.categorySlug]);
    if (!cat) return NextResponse.json({ error: 'Unknown category.' }, { status: 400 });
    categoryId = cat.id;
  }
  const row = await one<{ id: number }>(
    `INSERT INTO gameverse.dev_submissions (studio_id, title, description, instructions, category_id, devices, ownership, play_url)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [ctx.studio.id, d.title, d.description, d.instructions ?? '', categoryId, d.devices ?? ['desktop'], d.ownership, d.playUrl ?? '']
  );
  await logSubmissionEvent(row!.id, ctx.user.email, 'created', 'Draft created by studio.');
  return NextResponse.json({ ok: true, id: row!.id, status: 'draft' }, { status: 201 });
}
