import { currentAdmin } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { formatMoney } from '@/lib/money';
import Link from 'next/link';
import DigestPanel from '@/components/admin/DigestPanel';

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
       (SELECT count(*) FROM gameverse.games WHERE status IN ('draft','review'))::int AS pending_games,
       (SELECT count(*) FROM gameverse.products WHERE status='published')::int AS store_products,
       (SELECT count(*) FROM gameverse.orders WHERE status IN ('paid','fulfilled'))::int AS fulfilled_orders,
       (SELECT coalesce(sum(amount_cents)::bigint, 0) FROM gameverse.payments WHERE status='completed') AS gross_cents,
       (SELECT count(*) FROM gameverse.memberships WHERE tier <> 'free')::int AS paying_members,
       (SELECT count(*) FROM gameverse.community_reports WHERE status='open')::int AS open_community_reports`
  );
  const dig = await one<{ n: number }>(`SELECT count(*)::int AS n FROM gameverse.users WHERE digest_optin = true`);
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
  /* R103: developer portal + partnership pipeline + real system events */
  const dev = await one(
    `SELECT
       (SELECT count(*) FROM gameverse.dev_submissions WHERE status IN ('submitted','under_review'))::int AS queue,
       (SELECT count(*) FROM gameverse.dev_submissions WHERE status='approved')::int AS approved,
       (SELECT count(*) FROM gameverse.dev_submissions WHERE status='published')::int AS published,
       (SELECT count(*) FROM gameverse.dev_studios)::int AS studios,
       (SELECT count(*) FROM gameverse.partnership_inquiries WHERE status='new')::int AS inquiries`
  );
  const events = await q<{ kind: string; detail: string; created_at: string }>(
    `SELECT kind, detail::text AS detail, created_at FROM gameverse.system_events ORDER BY id DESC LIMIT 8`
  );
  const cards = [
    ['Published games', totals?.published_games],
    ['Pending (draft/review)', totals?.pending_games],
    ['Play sessions', totals?.play_sessions],
    ['Download clicks', totals?.downloads],
    ['Registered users', totals?.users],
    ['Reviews', totals?.reviews],
    ['Open reports', totals?.open_reports]
  ] as const;

  const commerceCards = [
    ['Store products', totals?.store_products ?? 0, '/admin/store'],
    ['Fulfilled orders', totals?.fulfilled_orders ?? 0, '/admin/store'],
    ['Gross revenue', formatMoney(Number(totals?.gross_cents ?? 0), 'USD'), '/admin/analytics'],
    ['Plus & Pro members', totals?.paying_members ?? 0, '/admin/memberships'],
    ['Community reports', totals?.open_community_reports ?? 0, '/admin/community']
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

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {commerceCards.map(([label, value, href]) => (
          <Link key={label} href={href} className="panel no-underline p-4" style={{ color: 'var(--text)' }}>
            <p className="mut tiny">{label}</p>
            <p className="text-xl font-extrabold" style={{ color: 'var(--green)' }}>{String(value)}</p>
          </Link>
        ))}
      </div>

      <p className="mut tiny mt-3">All figures are live database counts — sessions, downloads and payments are recorded per real event only.</p>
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
      <h2 className="mt-8 text-lg font-bold">Developer portal & partnerships</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link className="btn ghost small" href="/admin/analytics" data-testid="admin-analytics-link">Traffic & revenue analytics</Link>
        <Link className="btn ghost small" href="/admin/collections">Collections & GOTD</Link>
        <Link className="btn ghost small" href="/admin/store" data-testid="admin-store-link">Store</Link>
        <Link className="btn ghost small" href="/admin/memberships" data-testid="admin-memberships-link">Memberships</Link>
        <Link className="btn ghost small" href="/admin/community" data-testid="admin-community-link">Community moderation</Link>
        <Link className="btn ghost small" href="/admin/news" data-testid="admin-news-link">News CMS</Link>
      </div>
      <DigestPanel optedIn={dig?.n ?? 0} />
      <div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {([
          ['Review queue', dev?.queue, '/admin/submissions'],
          ['Approved (unpublished)', dev?.approved, '/admin/submissions'],
          ['Published community games', dev?.published, '/admin/submissions'],
          ['Registered studios', dev?.studios, '/admin/submissions'],
          ['New partnership inquiries', dev?.inquiries, '/admin/partnerships']
        ] as const).map(([label, value, href]) => (
          <Link key={label} className="panel no-underline p-4" style={{ color: 'var(--text)' }} href={href}>
            <p className="mut tiny">{label}</p>
            <p className="text-2xl font-extrabold" style={{ color: 'var(--violet)' }}>{value ?? 0}</p>
          </Link>
        ))}
      </div>
      <h2 className="mt-8 text-lg font-bold">System events (audit & monitoring)</h2>
      {events.length === 0 ? <p className="mut tiny mt-2">No events recorded yet.</p> : (
        <table className="table mt-3" data-testid="system-events">
          <thead><tr><th>When</th><th>Event</th><th>Detail</th></tr></thead>
          <tbody>
            {events.map((e, i) => (
              <tr key={i}><td className="mut tiny">{new Date(e.created_at).toISOString().slice(0, 16).replace('T', ' ')}</td><td><span className="badge">{e.kind}</span></td><td className="mut tiny" style={{ maxWidth: 420, overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.detail}</td></tr>
            ))}
          </tbody>
        </table>
      )}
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
