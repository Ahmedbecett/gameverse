import { NextRequest, NextResponse } from 'next/server';
import { requireStudio, getSubmission, logSubmissionEvent, COVER_PATH } from '@/lib/devportal';
import { checkImage } from '@/lib/zip';
import { limits } from '@/lib/rate-limit';
import { transaction } from '@/lib/db';

type Params = { params: Promise<{ id: string }> };

/* Cover screenshot for the submission (PNG/JPG/WebP up to 1.5MB), stored with
   the build and served from the same sandboxed route as the game files. */
export async function POST(req: NextRequest, { params }: Params) {
  const id = Number((await params).id);
  const ctx = await requireStudio();
  if ('error' in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  const s = await getSubmission(id);
  if (!s) return NextResponse.json({ error: 'Submission not found.' }, { status: 404 });
  if (s.studio_id !== ctx.studio.id && ctx.user.role !== 'admin') return NextResponse.json({ error: 'Not your submission.' }, { status: 403 });
  if (!(await limits.devUpload(ctx.user.email))) return NextResponse.json({ error: 'Too many uploads — try again later.' }, { status: 429 });
  const form = await req.formData();
  const file = form.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: 'Attach the image as form field "file".' }, { status: 400 });
  const buf = Buffer.from(await file.arrayBuffer());
  const checked = checkImage(buf, file.name || 'cover.png');
  if ('error' in checked) return NextResponse.json({ error: checked.error }, { status: 400 });
  const path = `${COVER_PATH}.png`;
  await transaction(async (client) => {
    await client.query(
      `INSERT INTO gameverse.dev_build_files (submission_id, path, mime, size, data) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (submission_id, path) DO UPDATE SET mime = EXCLUDED.mime, size = EXCLUDED.size, data = EXCLUDED.data`,
      [id, path, checked.mime, buf.length, buf]);
    if (s.published_game_id) {
      await client.query(`UPDATE gameverse.games SET cover_image = $1, updated_at = now() WHERE id = $2`, [`/api/dev-build/${id}/${path}`, s.published_game_id]);
    }
  });
  await logSubmissionEvent(id, ctx.user.email, 'screenshot_uploaded', file.name);
  return NextResponse.json({ ok: true, path });
}
