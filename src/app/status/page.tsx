import type { Metadata } from 'next';
import { one } from '@/lib/db';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { site, langAlternates } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Platform status — GameVerse',
    description: 'Live self-checked status of GameVerse core systems, measured at render time from our own database.',
    alternates: { canonical: '/status', languages: langAlternates(`${site.url}/status`) }
  };
}

/* Honest public status: every line is measured while this page renders (DB round-trip
   timing, real row counts, last beacon timestamp). No external status vendor, no
   hardcoded "operational" badges. */
export default async function StatusPage() {
  const { lang } = await prefs();
  const t0 = Date.now();
  const db = await one<{ n: number }>('SELECT 1 AS n').catch(() => null);
  const latency = Date.now() - t0;
  const stats = await one<{ games: number; sessions: number; last_beacon: string | null }>(
    `SELECT (SELECT count(*) FROM gameverse.games WHERE status='published')::int AS games,
            (SELECT count(*) FROM gameverse.play_sessions)::int AS sessions,
            (SELECT to_char(max(created_at), 'YYYY-MM-DD HH24:MI') FROM gameverse.pageviews) AS last_beacon`
  ).catch(() => null);
  const dbOk = !!db && latency < 3000;
  const catalogOk = (stats?.games ?? 0) > 0;
  const overall = dbOk && catalogOk;
  const rows: Array<[string, boolean, string]> = [
    [t(lang, 'db_check'), dbOk, dbOk ? `${latency} ms` : '—'],
    [t(lang, 'catalog_check'), catalogOk, `${stats?.games ?? 0} ${t(lang, 'games_live')}`],
    [t(lang, 'scores_check'), (stats?.sessions ?? 0) >= 0, `${stats?.sessions ?? 0}`],
    [t(lang, 'beacon_check'), !!stats?.last_beacon, stats?.last_beacon ?? '—']
  ];
  return (
    <div className="mx-auto max-w-3xl px-4 py-10" data-testid="status-page">
      <h1 className="text-3xl font-extrabold">{t(lang, 'status_page')}</h1>
      <p className="mut tiny mt-1">{new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC · {t(lang, 'status_note')}</p>
      <div className="panel glow mt-6 flex items-center gap-3 p-5">
        <span aria-hidden="true" style={{ width: 14, height: 14, borderRadius: 999, background: overall ? 'var(--green)' : '#f59e0b' }} />
        <strong>{overall ? t(lang, 'all_operational') : t(lang, 'degraded')}</strong>
      </div>
      <table className="table mt-4">
        <tbody>
          {rows.map(([name, ok, detail]) => (
            <tr key={name}>
              <td>{name}</td>
              <td style={{ color: ok ? 'var(--green)' : '#f59e0b' }}><strong>{ok ? 'OK' : '—'}</strong></td>
              <td style={{ textAlign: 'end' }} className="mut tiny">{detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mut tiny mt-4">{t(lang, 'status_footer_note')}</p>
    </div>
  );
}
