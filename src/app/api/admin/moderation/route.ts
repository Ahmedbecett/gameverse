import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { q, exec } from '@/lib/db';
import { z } from 'zod';

const patchReport = z.object({ reportId: z.number().int(), status: z.enum(['open', 'reviewed', 'dismissed']) });
const deleteReview = z.object({ reviewId: z.number().int() });

export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  const reports = await q(
    `SELECT r.id, r.reason, r.status, r.created_at, g.title, g.slug, COALESCE(u.email,'guest') AS reporter
       FROM gameverse.reports r JOIN gameverse.games g ON g.id = r.game_id LEFT JOIN gameverse.users u ON u.id = r.user_id
      ORDER BY r.created_at DESC LIMIT 50`
  );
  const reviews = await q(
    `SELECT r.id, r.rating, r.comment, r.created_at, g.title, g.slug, u.email
       FROM gameverse.reviews r JOIN gameverse.games g ON g.id = r.game_id JOIN gameverse.users u ON u.id = r.user_id
      ORDER BY r.created_at DESC LIMIT 50`
  );
  return NextResponse.json({ reports, reviews });
}

export async function PATCH(req: NextRequest) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  const parsed = patchReport.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
  await exec(`UPDATE gameverse.reports SET status = $1 WHERE id = $2`, [parsed.data.status, parsed.data.reportId]);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  const parsed = deleteReview.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
  await exec(`DELETE FROM gameverse.reviews WHERE id = $1`, [parsed.data.reviewId]);
  return NextResponse.json({ ok: true });
}
