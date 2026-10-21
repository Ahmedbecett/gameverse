import { currentAdmin } from '@/lib/auth';
import { one, q } from '@/lib/db';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function AdminDashboard() {
  const admin = await currentAdmin();
  if (!admin) return null;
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
    `SELECT g.id, g.title, g.slug, g.status,
            (SELECT count(*) FROM gameverse.play_sessions p WHERE p.game_id=g.id)::int AS sessions,
            (SELECT count(*) FROM gameverse.downloads d WHERE d.game_id=g.id)::int AS downloads
       FROM gameverse.games g ORDER BY sessions DESC LIMIT 12`
  );
  /* R101-A4: real self-hosted traffic (pageviews beacon), last 7 days */
  const traffic = await one(
    `SELECT count(*)::int AS total, count(*) FILTER (WHERE created_at > now() - interval '7 days')::int AS week
       FROM gameverse.pageviews`
  );
  const topCountries = await q<{ country: string | null; n: number }>(
    `SELECT country, count(*)::int AS n FROM gameverse.pageviews
      WHERE created_at > now() - interval '7 days' GROUP BY 1 ORDER BY 2 DESC LIMIT 6`
  );
  const topPaths = await q<{ path: string; n: number }>(
    `SELECT path, count(*)::int AS n FROM gameverse.pageviews
      WHERE created_at > now() - interval '7 days' GROUP BY 1 ORDER BY 2 DESC LIMIT 8`
  );
  const cards = [
    ['Published games', totals?.published_games], ['Pending (draft/review)', totals?.pending_games],
    ['Play sessions', totals?.play_sessions], ['Download clicks', totals?.downloads],
    ['Registered users', totals?.users], ['Reviews', totals?.reviews], ['Open reports', totals?.open_reports]
  ] as const;
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-7">
        {cards.map(([label, value]) => (
          <div key={label} className="panel p-4">
            <p className="mut tiny">{label}</p>
            <p className="text-2xl font-extrabold" style={{ color: 'var(--electric)' }}>{value ?? 0}</p>
          </div>
        ))}
      </div>
      <p className="mut tiny mt-3">All figures are live database counts — sessions and downloads are recorded per real event only.</p>
      <h2 className="mt-8 text-lg font-bold">Per-game activity</h2>
      <table className="table mt-3">
        <thead><tr><th>Game</th><th>Status</th><th>Sessions</th><th>Downloads</th><th></th></tr></thead>
        <tbody>
          {perGame.map((r) => (
            <tr key={r.slug}>
              <td>{r.title}</td><td><span className="badge">{r.status}</span></td><td>{r.sessions}</td><td>{r.downloads}</td>
              <td><Link className="btn ghost small" href={`/admin/games/${r.id}`}>Edit</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2 className="mt-8 text-lg font-bold">Traffic (self-hosted, last 7 days)</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="panel p-4">
          <p className="mut tiny">Pageviews (7d / all-time)</p>
          <p className="text-2xl font-extrabold" style={{ color: 'var(--electric)' }}>{traffic?.week ?? 0} / {traffic?.total ?? 0}</p>
        </div>
        <div className="panel p-4">
          <p className="mut tiny">Top countries (7d)</p>
          <p className="mt-1 text-sm font-bold">
            {topCountries.length === 0 ? 'No data yet' : topCountries.map((c) => `${c.country ?? '??'} ${c.n}`).join(' · ')}
          </p>
        </div>
      </div>
      <table className="table mt-3">
        <thead><tr><th>Path</th><th>Views (7d)</th></tr></thead>
        <tbody>
          {topPaths.map((p) => (<tr key={p.path}><td>{p.path}</td><td>{p.n}</td></tr>))}
          {topPaths.length === 0 ? <tr><td colSpan={2}>No pageviews recorded yet.</td></tr> : null}
        </tbody>
      </table>
      <p className="mut tiny mt-3">Traffic figures come from our own first-party beacon — no third-party analytics, no invented numbers.</p>
    </div>
  );
}
