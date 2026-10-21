import { NextRequest, NextResponse } from 'next/server';
import { requireStudio, getSubmission, logSubmissionEvent, submissionEvents, type Submission, type Studio } from '@/lib/devportal';
import type { SessionUser } from '@/lib/auth';
import { submissionCreateSchema } from '@/lib/validation';
import { limits } from '@/lib/rate-limit';
import { exec, one, q } from '@/lib/db';

type Params = { params: Promise<{ id: string }> };

type LoadResult =
  | { error: string; status: number }
  | { notFound: true }
  | { forbidden: true }
  | { ctx: { user: SessionUser; studio: Studio }; s: Submission; admin: boolean };

async function loadOwned(id: number): Promise<LoadResult> {
  const ctx = await requireStudio();
  if ('error' in ctx) return { error: ctx.error, status: ctx.status };
  const s = await getSubmission(id);
  if (!s) return { notFound: true };
  const admin = ctx.user.role === 'admin';
  if (s.studio_id !== ctx.studio.id && !admin) return { forbidden: true };
  return { ctx, s, admin };
}

const respond = (r: LoadResult) => {
  if ('error' in r) return NextResponse.json({ error: r.error }, { status: r.status });
  if ('notFound' in r) return NextResponse.json({ error: 'Submission not found.' }, { status: 404 });
  if ('forbidden' in r) return NextResponse.json({ error: 'Not your submission.' }, { status: 403 });
  return null;
};

export async function GET(req: NextRequest, { params }: Params) {
  const id = Number((await params).id);
  const r = await loadOwned(id);
  const bad = respond(r);
  if (bad) return bad;
  if ('error' in r || 'notFound' in r || 'forbidden' in r) return bad!;
  const [events, files, screenshot] = await Promise.all([
    submissionEvents(id),
    q<{ path: string; size: number }>(`SELECT path, size FROM gameverse.dev_build_files WHERE submission_id = $1 AND path NOT LIKE '__gv__%' ORDER BY path LIMIT 400`, [id]),
    one<{ path: string }>(`SELECT path FROM gameverse.dev_build_files WHERE submission_id = $1 AND path LIKE '__gv__/cover%' LIMIT 1`, [id])
  ]);
  return NextResponse.json({ submission: r.s, events, files, hasScreenshot: Boolean(screenshot) });
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const id = Number((await params).id);
  const r = await loadOwned(id);
  const bad = respond(r);
  if (bad) return bad;
  if ('error' in r || 'notFound' in r || 'forbidden' in r) return bad!;
  const s = r.s;
  if (!['draft', 'rejected'].includes(s.status)) {
    return NextResponse.json({ error: 'Only drafts or rejected submissions can be edited.' }, { status: 409 });
  }
  if (!(await limits.devWrite(r.ctx.user.email))) return NextResponse.json({ error: 'Too many changes — try again later.' }, { status: 429 });
  const parsed = submissionCreateSchema.partial().safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
  const d = parsed.data;
  let categoryId = s.category_id;
  if (d.categorySlug !== undefined) {
    categoryId = d.categorySlug
      ? (await one<{ id: number }>(`SELECT id FROM gameverse.categories WHERE slug = $1`, [d.categorySlug]))?.id ?? null
      : null;
  }
  await exec(
    `UPDATE gameverse.dev_submissions SET
       title = COALESCE($1, title), description = COALESCE($2, description), instructions = COALESCE($3, instructions),
       category_id = $4, devices = COALESCE($5, devices), ownership = COALESCE($6, ownership),
       play_url = COALESCE($7, play_url), updated_at = now()
     WHERE id = $8`,
    [d.title ?? null, d.description ?? null, d.instructions ?? null, categoryId, d.devices ?? null, d.ownership ?? null, d.playUrl ?? null, id]
  );
  if (s.status === 'rejected') {
    await exec(`UPDATE gameverse.dev_submissions SET status = 'draft' WHERE id = $1`, [id]);
    await logSubmissionEvent(id, r.ctx.user.email, 'reopened', 'Rejected submission edited — moved back to draft.');
  } else {
    await logSubmissionEvent(id, r.ctx.user.email, 'updated', 'Draft details updated.');
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const id = Number((await params).id);
  const r = await loadOwned(id);
  const bad = respond(r);
  if (bad) return bad;
  if ('error' in r || 'notFound' in r || 'forbidden' in r) return bad!;
  if (['published', 'suspended'].includes(r.s.status)) {
    return NextResponse.json({ error: 'Published games cannot be deleted by the studio — contact the admin to unpublish.' }, { status: 409 });
  }
  await exec(`DELETE FROM gameverse.dev_submissions WHERE id = $1`, [id]);
  await exec(`INSERT INTO gameverse.system_events (kind, detail) VALUES ('submission_deleted', $1)`, [JSON.stringify({ id, by: r.ctx.user.email })]);
  return NextResponse.json({ ok: true });
}
