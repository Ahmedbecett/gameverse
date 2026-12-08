import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { q, exec, one } from '@/lib/db';
import { limits } from '@/lib/rate-limit';
import { getSubmission, logSubmissionEvent, submissionEvents, publishSubmission } from '@/lib/devportal';
import { dispatchSubmissionEvent } from '@/lib/devkeys';
import { logSystemEvent } from '@/lib/achievements';
import { z } from 'zod';

const actionSchema = z.object({
  submissionId: z.number().int().positive(),
  action: z.enum(['open', 'approve', 'reject', 'publish', 'suspend', 'resume', 'remove']),
  notes: z.string().trim().max(1000).optional().or(z.literal(''))
});

export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  const submissions = await q(
    `SELECT s.id, s.title, s.status, s.version, s.build_files, s.build_size, s.play_url, s.security_report,
            s.review_notes, s.created_at, s.updated_at, s.published_game_id, g.slug AS published_slug,
            st.studio_name, st.contact_email AS studio_email, st.website, c.name AS category_name
       FROM gameverse.dev_submissions s
       JOIN gameverse.dev_studios st ON st.id = s.studio_id
       LEFT JOIN gameverse.games g ON g.id = s.published_game_id
       LEFT JOIN gameverse.categories c ON c.id = s.category_id
      WHERE s.status <> 'removed'
      ORDER BY CASE s.status WHEN 'submitted' THEN 0 WHEN 'under_review' THEN 1 WHEN 'approved' THEN 2 ELSE 3 END, s.updated_at DESC
      LIMIT 100`
  );
  return NextResponse.json({ submissions });
}

export async function POST(req: NextRequest) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  if (!(await limits.adminWrite(admin.email))) return NextResponse.json({ error: 'Rate limited.' }, { status: 429 });
  const parsed = actionSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
  const { submissionId, action, notes } = parsed.data;
  const s = await getSubmission(submissionId);
  if (!s) return NextResponse.json({ error: 'Submission not found.' }, { status: 404 });

  const setStatus = async (status: string, extra?: Record<string, unknown>) => {
    await exec(`UPDATE gameverse.dev_submissions SET status = $1, review_notes = COALESCE(NULLIF($2,''), review_notes), reviewed_at = now(), reviewed_by = $3, updated_at = now() WHERE id = $4`,
      [status, notes ?? '', admin.email, submissionId]);
    if (extra) await exec(`UPDATE gameverse.dev_submissions SET ${Object.keys(extra).map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = $${Object.keys(extra).length + 1}`,
      [...Object.values(extra), submissionId]);
    await logSubmissionEvent(submissionId, admin.email, action, notes ?? '');
    await logSystemEvent('dev_review_action', { submissionId, action, admin: admin.email, notes: (notes ?? '').slice(0, 200) });
    // Notify the studio's webhooks (best-effort, never blocks the review action).
    void dispatchSubmissionEvent(submissionId, 'submission.updated', {
      status, action, notes: (notes ?? '').slice(0, 500), by: 'admin'
    });
  };

  switch (action) {
    case 'open':
      if (s.status !== 'submitted') return NextResponse.json({ error: 'Only submitted items can be opened for review.' }, { status: 409 });
      await setStatus('under_review');
      break;
    case 'approve':
      if (!['submitted', 'under_review'].includes(s.status)) return NextResponse.json({ error: 'Not in review.' }, { status: 409 });
      await setStatus('approved');
      break;
    case 'reject':
      if (!['submitted', 'under_review', 'approved'].includes(s.status)) return NextResponse.json({ error: 'Cannot reject this status.' }, { status: 409 });
      if (!notes) return NextResponse.json({ error: 'Rejection requires notes for the developer.' }, { status: 400 });
      await setStatus('rejected');
      break;
    case 'publish': {
      if (s.status !== 'approved' && !(s.status === 'published' || s.status === 'suspended')) {
        return NextResponse.json({ error: 'Approve the submission first.' }, { status: 409 });
      }
      const rightsOk = (s.ownership ?? '').trim().length >= 10;
      if (!rightsOk) return NextResponse.json({ error: 'Ownership declaration missing — verify distribution rights before publishing.' }, { status: 409 });
      try {
        const gameId = await publishSubmission(s, admin.email);
        await logSubmissionEvent(submissionId, admin.email, 'published', `Catalog game id ${gameId}`);
        await logSystemEvent('dev_published', { submissionId, gameId, admin: admin.email });
        const game = await one<{ slug: string }>(`SELECT slug FROM gameverse.games WHERE id = $1`, [gameId]);
        void dispatchSubmissionEvent(submissionId, 'submission.published', {
          status: 'published', game_id: gameId, slug: game?.slug ?? null
        });
        return NextResponse.json({ ok: true, gameId, slug: game?.slug });
      } catch (err) {
        await logSystemEvent('dev_publish_error', { submissionId, message: String(err).slice(0, 300) });
        return NextResponse.json({ error: `Publish failed: ${String(err).slice(0, 200)}` }, { status: 500 });
      }
    }
    case 'suspend':
      if (s.status !== 'published') return NextResponse.json({ error: 'Only published games can be suspended.' }, { status: 409 });
      if (s.published_game_id) await exec(`UPDATE gameverse.games SET status = 'disabled', updated_at = now() WHERE id = $1`, [s.published_game_id]);
      await setStatus('suspended');
      break;
    case 'resume':
      if (s.status !== 'suspended') return NextResponse.json({ error: 'Only suspended games can resume.' }, { status: 409 });
      if (s.published_game_id) await exec(`UPDATE gameverse.games SET status = 'published', updated_at = now() WHERE id = $1`, [s.published_game_id]);
      await setStatus('published');
      break;
    case 'remove': {
      if (s.published_game_id) {
        await exec(`DELETE FROM gameverse.games WHERE id = $1`, [s.published_game_id]);
      }
      // notify before the row disappears (the dispatcher joins on it)
      void dispatchSubmissionEvent(submissionId, 'submission.removed', { status: 'removed', action: 'remove' });
      await exec(`DELETE FROM gameverse.dev_submissions WHERE id = $1`, [submissionId]);
      await logSystemEvent('dev_removed', { submissionId, admin: admin.email, notes: (notes ?? '').slice(0, 200) });
      break;
    }
  }
  const events = await submissionEvents(submissionId).catch(() => []);
  return NextResponse.json({ ok: true, events });
}
