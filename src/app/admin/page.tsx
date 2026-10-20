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
    </div>
  );
}
