import type { Metadata } from 'next';
import Link from 'next/link';
import { currentUser } from '@/lib/auth';
import { q, one } from '@/lib/db';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { site, langAlternates } from '@/lib/seo';
import Breadcrumbs from '@/components/seo/Breadcrumbs';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Achievements',
  description: 'Every GameVerse badge, earned only by real play sessions, reviews and favorites. See holder counts and your own progress.',
  alternates: { canonical: '/achievements', languages: langAlternates(`${site.url}/achievements`) },
  robots: { index: true, follow: true }
};

type Row = { key: string; name: string; name_ar: string; description: string; description_ar: string; icon: string; threshold: number; holders: string };

export default async function AchievementsPage() {
  const { lang } = await prefs();
  const user = await currentUser();

  const catalog = await q<Row>(
    `SELECT a.key, a.name, a.name_ar, a.description, a.description_ar, a.icon, a.threshold,
            count(ua.user_id)::text AS holders
       FROM gameverse.achievements a LEFT JOIN gameverse.user_achievements ua ON ua.achievement_id = a.id
      GROUP BY a.id ORDER BY a.id`
  );

  let earned = new Map<string, string>();
  let stats = { sessions: 0, distinct: 0, favorites: 0, reviews: 0, best: 0, originals: 0, minutes: 0 };
  if (user) {
    const mine = await q<{ key: string; awarded_at: string }>(
      `SELECT a.key, ua.awarded_at FROM gameverse.user_achievements ua JOIN gameverse.achievements a ON a.id = ua.achievement_id WHERE ua.user_id = $1`,
      [user.id]
    );
    earned = new Map(mine.map((m) => [m.key, m.awarded_at]));
    const s = await one<{ sessions: string; distinct: string; favorites: string; reviews: string; best: string; originals: string; sec: string }>(
      `SELECT (SELECT count(*)::text FROM gameverse.play_sessions WHERE user_id = $1) AS sessions,
              (SELECT count(DISTINCT game_id)::text FROM gameverse.play_sessions WHERE user_id = $1) AS distinct,
              (SELECT count(*)::text FROM gameverse.favorites WHERE user_id = $1) AS favorites,
              (SELECT count(*)::text FROM gameverse.reviews WHERE user_id = $1) AS reviews,
              (SELECT COALESCE(max(score), 0)::text FROM gameverse.play_sessions WHERE user_id = $1) AS best,
              (SELECT count(DISTINCT ps.game_id)::text FROM gameverse.play_sessions ps JOIN gameverse.games g ON g.id = ps.game_id WHERE ps.user_id = $1 AND g.play_kind = 'original') AS originals,
              (SELECT COALESCE(sum(duration_sec), 0)::text FROM gameverse.play_sessions WHERE user_id = $1) AS sec`,
      [user.id]
    );
    if (s) stats = { sessions: +s.sessions, distinct: +s.distinct, favorites: +s.favorites, reviews: +s.reviews, best: +s.best, originals: +s.originals, minutes: Math.floor(+s.sec / 60) };
  }

  const progressOf = (key: string): [number, number] => {
    switch (key) {
      case 'newcomer': return [user ? 1 : 0, 1];
      case 'first-play': return [Math.min(stats.sessions, 1), 1];
      case 'explorer': return [Math.min(stats.distinct, 5), 5];
      case 'veteran': return [Math.min(stats.sessions, 25), 25];
      case 'critic': return [Math.min(stats.reviews, 1), 1];
      case 'collector': return [Math.min(stats.favorites, 5), 5];
      case 'scorer-1k': return [Math.min(stats.best, 1000), 1000];
      case 'scorer-5k': return [Math.min(stats.best, 5000), 5000];
      case 'original-fan': return [Math.min(stats.originals, 5), 5];
      case 'marathoner': return [Math.min(stats.minutes, 60), 60];
      default: return [0, 1];
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { href: '/achievements', label: t(lang, 'ach_page_title') }]} />
      <h1 className="text-2xl font-extrabold">{t(lang, 'ach_page_title')}</h1>
      <p className="mut tiny mt-1">{t(lang, 'ach_page_sub')}</p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="ach-catalog">
        {catalog.map((a) => {
          const got = earned.get(a.key);
          const [cur, max] = progressOf(a.key);
          const pct = Math.round((cur / max) * 100);
          return (
            <div key={a.key} data-testid={`ach-card-${a.key}`} className="panel p-4"
              style={got ? { borderColor: '#22c55e', boxShadow: '0 0 0 1px #22c55e33' } : undefined}>
              <div className="flex items-start gap-3">
                <span aria-hidden="true" style={{ fontSize: 30, filter: got ? undefined : 'grayscale(1)', opacity: got ? 1 : 0.55 }}>{a.icon}</span>
                <div style={{ flex: 1 }}>
                  <p className="font-bold" style={{ fontSize: 14 }}>{lang === 'ar' && a.name_ar ? a.name_ar : a.name}</p>
                  <p className="mut tiny mt-1">{lang === 'ar' && a.description_ar ? a.description_ar : a.description}</p>
                  <p className="tiny mut mt-2">{a.holders} {t(lang, 'ach_holders')}</p>
                  {got ? (
                    <p className="tiny mt-2 font-bold" style={{ color: '#22c55e' }} data-testid={`ach-earned-${a.key}`}>
                      ✓ {t(lang, 'ach_earned_on')} {new Date(got).toISOString().slice(0, 10)}
                    </p>
                  ) : (
                    <div className="mt-2">
                      <div className="tiny mut">{t(lang, 'ach_locked')} · {t(lang, 'ach_progress')} {cur}/{max}</div>
                      <div className="mt-1 h-1.5 w-full rounded-full" style={{ background: '#1e2a44' }}>
                        <div className="h-1.5 rounded-full" style={{ width: `${pct}%`, background: 'linear-gradient(90deg,#22d3ee,#a78bfa)' }} />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <p className="tiny mut mt-6">
        <Link className="navlink" href="/leaderboards">{t(lang, 'nav_lead')}</Link> · <Link className="navlink" href="/challenges">{t(lang, 'nav_challenges')}</Link>
      </p>
    </div>
  );
}
