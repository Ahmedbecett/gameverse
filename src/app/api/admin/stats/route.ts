import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { one, q } from '@/lib/db';

/* Only numbers that actually exist in the database — no estimates, ever. */
export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  const totals = await one(
    `SELECT
       (SELECT count(*) FROM gameverse.users)::int AS users,
       (SELECT count(*) FROM gameverse.play_sessions)::int AS play_sessions,
       (SELECT count(*) FROM gameverse.downloads)::int AS downloads,
       (SELECT count(*) FROM gameverse.reviews)::int AS reviews,
       (SELECT count(*) FROM gameverse.reports WHERE status='open')::int AS open_reports,
       (SELECT count(*) FROM gameverse.games WHERE status='published')::int AS published_games,
       (SELECT count(*) FROM gameverse.games WHERE status IN ('draft','review'))::int AS pending_games`
  );
  const perGame = await q(
    `SELECT g.title, g.slug, g.status,
            (SELECT count(*) FROM gameverse.play_sessions p WHERE p.game_id=g.id)::int AS sessions,
            (SELECT count(*) FROM gameverse.downloads d WHERE d.game_id=g.id)::int AS downloads,
            COALESCE((SELECT avg(r.rating) FROM gameverse.reviews r WHERE r.game_id=g.id), 0)::float(2) AS rating
       FROM gameverse.games g ORDER BY sessions DESC LIMIT 20`
  );
  return NextResponse.json({ totals, perGame });
}
