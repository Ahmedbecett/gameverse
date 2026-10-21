import { NextRequest, NextResponse } from 'next/server';
import { requireStudio, getSubmission, logSubmissionEvent } from '@/lib/devportal';
import { limits } from '@/lib/rate-limit';
import { exec, one } from '@/lib/db';
import { sendMail } from '@/lib/mail';

type Params = { params: Promise<{ id: string }> };

/* Draft → Submitted. Requires either an uploaded build that passed the automated
   security checks, or an approved external playable URL. Admins are notified by email. */
export async function POST(req: NextRequest, { params }: Params) {
  const id = Number((await params).id);
  const ctx = await requireStudio();
  if ('error' in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  const s = await getSubmission(id);
  if (!s) return NextResponse.json({ error: 'Submission not found.' }, { status: 404 });
  if (s.studio_id !== ctx.studio.id) return NextResponse.json({ error: 'Not your submission.' }, { status: 403 });
  if (s.status !== 'draft') return NextResponse.json({ error: 'Only drafts can be submitted for review.' }, { status: 409 });
  if (!(await limits.devWrite(ctx.user.email))) return NextResponse.json({ error: 'Too many actions — try again later.' }, { status: 429 });

  const buildRow = await one<{ n: string }>(`SELECT count(*)::text AS n FROM gameverse.dev_build_files WHERE submission_id = $1 AND path = 'index.html'`, [id]);
  const hasBuild = s.build_entry !== '' && Number(buildRow?.n ?? 0) > 0;
  const verdict = String((s.security_report as Record<string, unknown>)?.verdict ?? '');
  if (!hasBuild && !s.play_url) {
    return NextResponse.json({ error: 'Upload a ZIP build (must contain index.html) or provide an approved playable URL first.' }, { status: 409 });
  }
  if (hasBuild && verdict !== 'pass') {
    return NextResponse.json({ error: 'The uploaded build did not pass the automated security checks — fix the reported issues and re-upload.' }, { status: 409 });
  }
  await exec(`UPDATE gameverse.dev_submissions SET status = 'submitted', updated_at = now() WHERE id = $1`, [id]);
  await logSubmissionEvent(id, ctx.user.email, 'submitted', 'Sent for admin review.');
  const owner = process.env.ADMIN_EMAIL ?? 'ahmedbecetti41@gmail.com';
  await sendMail(owner, `GameVerse dev portal: new submission "${s.title}"`,
    `Studio: ${ctx.studio.studio_name} (${ctx.studio.contact_email})\nSubmission #${id} — ${s.title}\nStatus: submitted, awaiting review.\n\nReview it in the admin panel: /admin/submissions`);
  return NextResponse.json({ ok: true, status: 'submitted' });
}
