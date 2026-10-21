import { NextRequest, NextResponse } from 'next/server';
import { requireStudio, getSubmission } from '@/lib/devportal';
import { one } from '@/lib/db';

type Params = { params: Promise<{ id: string }> };

/* Real developer statistics — only what is actually recorded. Revenue fields are
   explicitly NOT simulated: revenue sharing is reported as not active until the
   required contracts and payment integrations exist (spec §E). */
export async function GET(req: NextRequest, { params }: Params) {
  const id = Number((await params).id);
  const ctx = await requireStudio();
  if ('error' in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  const s = await getSubmission(id);
  if (!s) return NextResponse.json({ error: 'Submission not found.' }, { status: 404 });
  if (s.studio_id !== ctx.studio.id && ctx.user.role !== 'admin') return NextResponse.json({ error: 'Not your submission.' }, { status: 403 });

  if (!s.published_game_id || !s.published_slug) {
    return NextResponse.json({
      stats: null,
      revenueShare: { active: false, note: 'Revenue sharing is not active yet — it will be enabled after contracts, payment arrangements and fraud controls are in place.' }
    });
  }
  const stats = await one<{ launches: string; pageviews: string; reviews: string; rating_avg: string | null; favorites: string; players: string }>(
    `SELECT
       (SELECT count(*) FROM gameverse.play_sessions p WHERE p.game_id = $1)::text AS launches,
       (SELECT count(*) FROM gameverse.pageviews v WHERE v.path = $2)::text AS pageviews,
       (SELECT count(*) FROM gameverse.reviews r WHERE r.game_id = $1)::text AS reviews,
       (SELECT avg(r.rating) FROM gameverse.reviews r WHERE r.game_id = $1)::text AS rating_avg,
       (SELECT count(*) FROM gameverse.favorites f WHERE f.game_id = $1)::text AS favorites,
       (SELECT count(DISTINCT p.user_id) FROM gameverse.play_sessions p WHERE p.game_id = $1 AND p.user_id IS NOT NULL)::text AS players`,
    [s.published_game_id, `/games/${s.published_slug}`]
  );
  return NextResponse.json({
    stats: { slug: s.published_slug, ...stats },
    revenueShare: { active: false, note: 'Revenue sharing is not active yet — it will be enabled after contracts, payment arrangements and fraud controls are in place.' }
  });
}
