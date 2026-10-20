import { currentAdmin } from '@/lib/auth';
import { q } from '@/lib/db';
import ModerationActions from './ModerationActions';

export const dynamic = 'force-dynamic';

export default async function AdminModeration() {
  const admin = await currentAdmin();
  if (!admin) return null;
  const reports = await q(
    `SELECT r.id, r.reason, r.status, r.created_at, g.title, COALESCE(u.email,'guest') AS reporter
       FROM gameverse.reports r JOIN gameverse.games g ON g.id = r.game_id LEFT JOIN gameverse.users u ON u.id = r.user_id
      ORDER BY r.created_at DESC LIMIT 50`
  );
  const reviews = await q(
    `SELECT r.id, r.rating, r.comment, r.created_at, g.title, u.email
       FROM gameverse.reviews r JOIN gameverse.games g ON g.id = r.game_id JOIN gameverse.users u ON u.id = r.user_id
      ORDER BY r.created_at DESC LIMIT 50`
  );
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <section>
        <h2 className="text-lg font-bold">Reports ({reports.length})</h2>
        {reports.length === 0 ? <p className="mut tiny mt-2">No reports.</p> : (
          <table className="table mt-3">
            <thead><tr><th>Game</th><th>Reason</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.id}>
                  <td>{r.title}<br /><span className="mut tiny">{r.reporter}</span></td>
                  <td className="tiny">{r.reason}</td>
                  <td><span className="badge">{r.status}</span></td>
                  <td><ModerationActions kind="report" id={r.id} status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <section>
        <h2 className="text-lg font-bold">Reviews ({reviews.length})</h2>
        {reviews.length === 0 ? <p className="mut tiny mt-2">No reviews yet.</p> : (
          <table className="table mt-3">
            <thead><tr><th>Game</th><th>Review</th><th></th></tr></thead>
            <tbody>
              {reviews.map((r) => (
                <tr key={r.id}>
                  <td>{r.title}<br /><span className="mut tiny">{r.email} · ★{r.rating}</span></td>
                  <td className="tiny">{r.comment || '—'}</td>
                  <td><ModerationActions kind="review" id={r.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
