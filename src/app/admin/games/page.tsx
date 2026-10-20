import Link from 'next/link';
import { currentAdmin } from '@/lib/auth';
import { q } from '@/lib/db';
import LinkCheckAll from './LinkCheckAll';

export const dynamic = 'force-dynamic';

export default async function AdminGames() {
  const admin = await currentAdmin();
  if (!admin) return null;
  const games = await q(
    `SELECT g.id, g.title, g.slug, g.status, g.game_type, g.link_status, c.name AS category
       FROM gameverse.games g LEFT JOIN gameverse.categories c ON c.id = g.category_id
      ORDER BY g.created_at DESC`
  );
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Games ({games.length})</h2>
        <div className="flex gap-2">
          <LinkCheckAll />
          <Link className="btn small" href="/admin/games/new">+ New game</Link>
        </div>
      </div>
      <table className="table mt-4">
        <thead><tr><th>Title</th><th>Category</th><th>Type</th><th>Status</th><th>Link</th><th></th></tr></thead>
        <tbody>
          {games.map((g) => (
            <tr key={g.id}>
              <td>{g.title}<span className="mut tiny"> /{g.slug}</span></td>
              <td>{g.category ?? '—'}</td>
              <td><span className="badge">{g.game_type}</span></td>
              <td><span className={`badge ${g.status === 'published' ? 'ok' : ''}`}>{g.status}</span></td>
              <td><span className={`badge ${g.link_status === 'ok' ? 'ok' : g.link_status === 'broken' ? 'bad' : ''}`}>{g.link_status}</span></td>
              <td className="flex gap-2">
                <Link className="btn ghost small" href={`/admin/games/${g.id}`}>Edit</Link>
                <Link className="btn ghost small" href={`/games/${g.slug}`}>View</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
