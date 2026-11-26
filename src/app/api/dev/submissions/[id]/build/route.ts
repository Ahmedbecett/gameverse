import { NextRequest, NextResponse } from 'next/server';
import { requireStudio, getSubmission, logSubmissionEvent } from '@/lib/devportal';
import { parseZip } from '@/lib/zip';
import { limits } from '@/lib/rate-limit';
import { exec, transaction } from '@/lib/db';
import { logSystemEvent } from '@/lib/achievements';

type Params = { params: Promise<{ id: string }> };

/* Uploads an authorized HTML5 ZIP build (max 4MB, web-game file types only).
   Files are stored in Postgres and served later from a sandboxed route.
   Alternatively the studio can record an approved external playable URL. */
export async function POST(req: NextRequest, { params }: Params) {
  const id = Number((await params).id);
  const ctx = await requireStudio();
  if ('error' in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  const s = await getSubmission(id);
  if (!s) return NextResponse.json({ error: 'Submission not found.' }, { status: 404 });
  if (s.studio_id !== ctx.studio.id && ctx.user.role !== 'admin') return NextResponse.json({ error: 'Not your submission.' }, { status: 403 });
  if (!['draft', 'rejected', 'submitted', 'under_review'].includes(s.status)) {
    return NextResponse.json({ error: 'Builds can only be replaced while the submission is in draft or review.' }, { status: 409 });
  }
  if (!(await limits.devUpload(ctx.user.email))) return NextResponse.json({ error: 'Too many uploads — try again later.' }, { status: 429 });

  const ct = req.headers.get('content-type') ?? '';
  try {
    if (ct.includes('application/json')) {
      const body = await req.json().catch(() => ({}));
      const url = String(body.playUrl ?? '').trim();
      if (!/^https:\/\/.+\..+/.test(url) || url.length > 300) return NextResponse.json({ error: 'playUrl must be a valid https URL.' }, { status: 400 });
      await exec(`UPDATE gameverse.dev_submissions SET play_url = $1, updated_at = now() WHERE id = $2`, [url, id]);
      await logSubmissionEvent(id, ctx.user.email, 'play_url_set', url);
      return NextResponse.json({ ok: true, kind: 'url', report: { verdict: 'pass', reasons: [], warnings: ['External URL — admin will verify availability and rights before publishing.'] } });
    }

    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return NextResponse.json({ error: 'Attach the ZIP as form field "file".' }, { status: 400 });
    if (file.size > 4 * 1024 * 1024) return NextResponse.json({ error: 'ZIP exceeds the 4MB limit.' }, { status: 413 });
    const buf = Buffer.from(await file.arrayBuffer());
    const { entries, report } = parseZip(buf);
    if (report.verdict === 'fail') {
      await logSubmissionEvent(id, ctx.user.email, 'upload_rejected', report.reasons.join(' | '));
      await logSystemEvent('dev_upload_rejected', { submissionId: id, reasons: report.reasons });
      await exec(`UPDATE gameverse.dev_submissions SET security_report = $1, updated_at = now() WHERE id = $2`, [JSON.stringify(report), id]);
      return NextResponse.json({ ok: false, report }, { status: 422 });
    }
    // Keep the old build and platform cover intact if any insert fails.
    await transaction(async (client) => {
      const row = (await client.query<{ status: string }>(`SELECT status FROM gameverse.dev_submissions WHERE id = $1 FOR UPDATE`, [id])).rows[0];
      if (!row || !['draft', 'rejected', 'submitted', 'under_review'].includes(row.status)) throw new Error('submission-no-longer-editable');
      await client.query(`DELETE FROM gameverse.dev_build_files WHERE submission_id = $1 AND left(path, 7) <> '__gv__/'`, [id]);
      for (const e of entries) {
        await client.query(
          `INSERT INTO gameverse.dev_build_files (submission_id, path, mime, size, data) VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (submission_id, path) DO UPDATE SET mime = EXCLUDED.mime, size = EXCLUDED.size, data = EXCLUDED.data`,
          [id, e.path, e.mime, e.size, e.data]);
      }
      await client.query(
        `UPDATE gameverse.dev_submissions SET build_entry = 'index.html', build_size = $1, build_files = $2,
         security_report = $3, version = version + 1, updated_at = now() WHERE id = $4`,
        [buf.length, entries.length, JSON.stringify(report), id]);
    });
    await logSubmissionEvent(id, ctx.user.email, 'build_uploaded', `${entries.length} files, ${buf.length} bytes, security verdict: pass`);
    await logSystemEvent('dev_build_uploaded', { submissionId: id, files: entries.length, bytes: buf.length });
    return NextResponse.json({ ok: true, kind: 'zip', report });
  } catch (err) {
    await logSystemEvent('dev_upload_error', { submissionId: id, message: String(err).slice(0, 300) });
    return NextResponse.json({ error: 'Upload processing failed.' }, { status: 500 });
  }
}
