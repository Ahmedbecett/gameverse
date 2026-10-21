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
  const inbox = await q<{ id: number; name: string; email: string; message: string; created_at: string }>(
    `SELECT id, name, email, message, created_at FROM gameverse.support_messages ORDER BY created_at DESC LIMIT 50`
  );
  return (
    <div className="flex flex-col gap-8">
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
    <section id="support">
      <h2 className="text-lg font-bold">Support inbox ({inbox.length})</h2>
      {inbox.length === 0 ? <p className="mut tiny mt-2">No support messages yet.</p> : (
        <div className="mt-3 flex flex-col gap-3">
          {inbox.map((m) => (
            <article key={m.id} className="panel p-4">
              <p className="font-bold" style={{ fontSize: 14 }}>{m.name} <span className="mut tiny">· {m.email} · {new Date(m.created_at).toISOString().slice(0, 16).replace('T', ' ')}</span></p>
              <p className="mut tiny mt-1" style={{ whiteSpace: 'pre-wrap' }}>{m.message}</p>
            </article>
          ))}
        </div>
      )}
    </section>
    </div>
  );
}
