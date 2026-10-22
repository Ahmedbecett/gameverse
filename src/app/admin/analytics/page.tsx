import { currentAdmin } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

/* Owner-only traffic analytics from our FIRST-PARTY pageviews table only.
   No third-party tracker, no sampling, no invented numbers: every figure below
   is an aggregate of real beacon rows recorded by /api/pageview. */
export default async function AdminAnalyticsPage() {
  const admin = await currentAdmin();
  const { lang } = await prefs();
  if (!admin) return null;
  const [totals, series, topPaths, topCountries, recent] = await Promise.all([
    one<{ all_time: number; today: number; week: number; month: number }>(
      `SELECT count(*)::int AS all_time,
              count(*) FILTER (WHERE created_at >= current_date)::int AS today,
              count(*) FILTER (WHERE created_at > now() - interval '7 days')::int AS week,
              count(*) FILTER (WHERE created_at > now() - interval '30 days')::int AS month
         FROM gameverse.pageviews`
    ),
    q<{ d: string; n: number }>(
      `SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS d, count(*)::int AS n
         FROM gameverse.pageviews WHERE created_at > now() - interval '14 days'
        GROUP BY 1 ORDER BY 1`
    ),
    q<{ path: string; n: number }>(
      `SELECT path, count(*)::int AS n FROM gameverse.pageviews
        WHERE created_at > now() - interval '30 days' GROUP BY 1 ORDER BY 2 DESC LIMIT 10`
    ),
    q<{ country: string; n: number }>(
      `SELECT country, count(*)::int AS n FROM gameverse.pageviews
        WHERE created_at > now() - interval '30 days' AND country IS NOT NULL GROUP BY 1 ORDER BY 2 DESC LIMIT 8`
    ),
    /* live feed: the newest beacon rows, so fresh traffic is visible even when
       the 30-day top-10 is dominated by popular pages */
    q<{ path: string; country: string | null; at: string }>(
      `SELECT path, country, to_char(created_at, 'MM-DD HH24:MI:SS') AS at
         FROM gameverse.pageviews ORDER BY created_at DESC LIMIT 20`
    )
  ]);
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() - (13 - i) * 86400000).toISOString().slice(0, 10);
    return { d, n: series.find((s) => s.d === d)?.n ?? 0 };
  });
  const max = Math.max(1, ...days.map((x) => x.n));
  return (
    <div className="mx-auto max-w-5xl px-4 py-8" data-testid="admin-analytics">
      <h1 className="text-2xl font-extrabold">{t(lang, 'analytics')}</h1>
      <p className="mut tiny mt-1">First-party beacon data only — <Link className="navlink" href="/admin">← {t(lang, 'admin_area')}</Link></p>

      <div className="mt-4 grid gap-3 sm:grid-cols-4">
        {[['all', totals?.all_time ?? 0], [t(lang, 'views_today'), totals?.today ?? 0], ['7d', totals?.week ?? 0], ['30d', totals?.month ?? 0]].map(([label, n]) => (
          <div key={String(label)} className="panel p-4">
            <p className="mut tiny">{label === 'all' ? t(lang, 'total_views') : label}</p>
            <p className="text-2xl font-extrabold" style={{ color: 'var(--electric)' }}>{String(n)}</p>
          </div>
        ))}
      </div>

      <section className="panel mt-4 p-5">
        <h2 className="text-lg font-bold">{t(lang, 'last_14_days')}</h2>
        <svg viewBox="0 0 336 96" width="100%" height="96" role="img" aria-label={t(lang, 'last_14_days')} className="mt-3">
          {days.map((x, i) => {
            const h = Math.round((x.n / max) * 80);
            return (
              <g key={x.d}>
                <rect x={i * 24 + 4} y={88 - h} width="16" height={Math.max(h, 2)} rx="3" fill={x.n ? 'url(#ag)' : '#1e293b'} />
                <title>{x.d}: {x.n}</title>
              </g>
            );
          })}
          <defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#38bdf8" /><stop offset="1" stopColor="#a855f7" /></linearGradient></defs>
        </svg>
        {totals?.all_time === 0 && <p className="mut tiny mt-2">{t(lang, 'no_data_yet')}</p>}
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="panel p-5">
          <h2 className="text-lg font-bold">{t(lang, 'top_paths')}</h2>
          {topPaths.length === 0 ? <p className="mut tiny mt-2">{t(lang, 'no_data_yet')}</p> : (
            <table className="table mt-2"><tbody>
              {topPaths.map((r) => (
                <tr key={r.path}><td style={{ wordBreak: 'break-all' }}>{r.path}</td><td style={{ textAlign: 'end' }}><strong>{r.n}</strong></td></tr>
              ))}
            </tbody></table>
          )}
        </section>
        <section className="panel p-5">
          <h2 className="text-lg font-bold">{t(lang, 'top_countries')}</h2>
          {topCountries.length === 0 ? <p className="mut tiny mt-2">{t(lang, 'no_data_yet')}</p> : (
            <table className="table mt-2"><tbody>
              {topCountries.map((r) => (
                <tr key={r.country}><td>{r.country}</td><td style={{ textAlign: 'end' }}><strong>{r.n}</strong></td></tr>
              ))}
            </tbody></table>
          )}
        </section>
      </div>

      <section className="panel mt-4 p-5" data-testid="admin-analytics-recent">
        <h2 className="text-lg font-bold">{t(lang, 'recent_activity')}</h2>
        {recent.length === 0 ? <p className="mut tiny mt-2">{t(lang, 'no_data_yet')}</p> : (
          <table className="table mt-2"><tbody>
            {recent.map((r, i) => (
              <tr key={`${r.at}-${i}`}>
                <td style={{ wordBreak: 'break-all' }}>{r.path}</td>
                <td className="mut tiny">{r.country ?? '—'}</td>
                <td className="mut tiny" style={{ textAlign: 'end' }}>{r.at}</td>
              </tr>
            ))}
          </tbody></table>
        )}
      </section>
    </div>
  );
}
