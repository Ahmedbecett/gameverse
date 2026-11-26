import type { Metadata } from 'next';
import Link from 'next/link';
import { q } from '@/lib/db';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import { localizedAlternates } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Leaderboards', description: 'Global leaderboards for GameVerse original games — real recorded play sessions from registered players, weekly and all-time.', alternates: await localizedAlternates('/leaderboards') };
}

type Row = { slug: string; title: string; username: string | null; score: number; completed_at: string };

export default async function LeaderboardsPage() {
  const { lang } = await prefs();
  const games = await q<{ slug: string; title: string }>(
    `SELECT slug, title FROM gameverse.games WHERE game_type = 'play' AND status = 'published' ORDER BY title`
  );
  const boards = await q<Row>(
    `SELECT g.slug, g.title, u.username, p.score, p.completed_at::text
       FROM gameverse.play_sessions p
       JOIN gameverse.games g ON g.id = p.game_id
       LEFT JOIN gameverse.users u ON u.id = p.user_id
       WHERE p.score IS NOT NULL AND g.game_type = 'play' AND g.status = 'published'
         AND p.completed_at > now() - interval '7 days'
      ORDER BY g.slug, p.score DESC`
  );
  const byGame = new Map<string, Row[]>();
  for (const r of boards) byGame.set(r.slug, [...(byGame.get(r.slug) ?? []), r]);
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'lead_title') }]} />
<h1 className="text-3xl font-extrabold">{t(lang, 'lead_title')}</h1>
      <p className="mut mt-2">{t(lang, 'lead_sub')}</p>
      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {games.map((g) => {
          const rows = (byGame.get(g.slug) ?? []).slice(0, 5);
          return (
            <section key={g.slug} className="panel p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold"><Link href={`/games/${g.slug}`} className="no-underline">{g.title}</Link></h2>
                <span className="badge ok">{t(lang, 'weekly')}</span>
              </div>
              {rows.length === 0 ? (
                <p className="mut tiny mt-2">{t(lang, 'no_scores')}</p>
              ) : (
                <table className="table mt-2">
                  <thead><tr><th>#</th><th>{t(lang, 'player')}</th><th>{t(lang, 'score')}</th></tr></thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={`${r.slug}-${i}`}>
                        <td>{i + 1}</td>
                        <td>{r.username ? <Link className="navlink" href={`/players/${encodeURIComponent(r.username)}`}>{r.username}</Link> : '—'}</td>
                        <td className="font-bold">{r.score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
