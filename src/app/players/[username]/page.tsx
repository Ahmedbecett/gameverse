import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { one, q } from '@/lib/db';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { currentUser } from '@/lib/auth';
import { tierForUserId } from '@/lib/membership';
import { userAchievements } from '@/lib/achievements';
import { site, langAlternates } from '@/lib/seo';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import MemberBadge from '@/components/membership/MemberBadge';
import FollowButton from '@/components/community/FollowButton';

export const dynamic = 'force-dynamic';

/* C4 public player profile: username, join month, earned badges, social follow stats and real best
   scores only. Email, phone and favorites are never exposed; private profiles 404. */
export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username } = await params;
  return {
    title: `${username} — GameVerse player`,
    description: `Public GameVerse player profile: achievements and best scores recorded in real play sessions.`,
    alternates: { canonical: `/players/${encodeURIComponent(username)}`, languages: langAlternates(`${site.url}/players/${encodeURIComponent(username)}`) }
  };
}

export default async function PlayerProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const { lang } = await prefs();
  const viewer = await currentUser();
  const user = await one<{ id: string; username: string | null; created_at: string }>(
    `SELECT id, username, created_at FROM gameverse.users WHERE lower(username) = lower($1) AND profile_public = true ORDER BY created_at LIMIT 1`,
    [username]
  );
  if (!user) notFound();
  const [badges, stats, scores, tier, followStats, isFollowing] = await Promise.all([
    userAchievements(user.id),
    one<{ sessions: string; games: string; reviews: string }>(
      `SELECT (SELECT count(*) FROM gameverse.play_sessions WHERE user_id = $1)::text AS sessions,
              (SELECT count(DISTINCT game_id) FROM gameverse.play_sessions WHERE user_id = $1)::text AS games,
              (SELECT count(*) FROM gameverse.reviews WHERE user_id = $1)::text AS reviews`,
      [user.id]
    ),
    q<{ title: string; slug: string; score: number }>(
      `SELECT g.title, g.slug, max(p.score) AS score FROM gameverse.play_sessions p JOIN gameverse.games g ON g.id = p.game_id
        WHERE p.user_id = $1 AND p.score IS NOT NULL GROUP BY g.title, g.slug ORDER BY score DESC LIMIT 8`,
      [user.id]
    ),
    tierForUserId(user.id),
    one<{ followers: number; following: number }>(
      `SELECT (SELECT count(*)::int FROM gameverse.follows WHERE followed_id = $1) AS followers,
              (SELECT count(*)::int FROM gameverse.follows WHERE follower_id = $1) AS following`,
      [user.id]
    ),
    viewer && viewer.id !== user.id
      ? one(`SELECT 1 FROM gameverse.follows WHERE follower_id = $1 AND followed_id = $2`, [viewer.id, user.id]).then(Boolean)
      : Promise.resolve(false)
  ]);
  const joined = new Date(user.created_at).toISOString().slice(0, 7);
  return (
    <div className="mx-auto max-w-3xl px-4 py-8" data-testid="player-profile">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: `${t(lang, 'player_profile')}: ${user.username}` }]} />
      <div className="panel glow flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="flex items-center gap-4">
          <span className="flex items-center justify-center font-extrabold" style={{ width: 64, height: 64, borderRadius: 999, background: 'linear-gradient(135deg, var(--electric), var(--violet))', color: '#fff', fontSize: 26 }}>
            {(user.username ?? '?').slice(0, 1).toUpperCase()}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold">{user.username}</h1>
              <MemberBadge tier={tier} />
            </div>
            <p className="mut tiny mt-1">
              {t(lang, 'joined')} {joined} · {t(lang, 'public_stats_line')}
            </p>
            <p className="mut tiny mt-1">
              <strong>{followStats?.followers ?? 0}</strong> {t(lang, 'followers_label')} · <strong>{followStats?.following ?? 0}</strong> {t(lang, 'following_label')}
            </p>
          </div>
        </div>
        {viewer && viewer.id !== user.id ? (
          <FollowButton
            targetId={user.id}
            initialFollowing={isFollowing}
            followLabel={t(lang, 'follow_btn')}
            followingLabel={t(lang, 'following_btn')}
          />
        ) : null}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="panel p-4"><p className="mut tiny">{t(lang, 'play_sessions')}</p><p className="text-2xl font-extrabold" style={{ color: 'var(--electric)' }}>{stats?.sessions ?? 0}</p></div>
        <div className="panel p-4"><p className="mut tiny">{t(lang, 'games_played')}</p><p className="text-2xl font-extrabold" style={{ color: 'var(--violet)' }}>{stats?.games ?? 0}</p></div>
        <div className="panel p-4"><p className="mut tiny">{t(lang, 'reviews_written')}</p><p className="text-2xl font-extrabold" style={{ color: 'var(--green)' }}>{stats?.reviews ?? 0}</p></div>
      </div>

      <section className="panel mt-4 p-5" data-testid="player-badges">
        <h2 className="text-lg font-bold">{t(lang, 'achievements')}</h2>
        {badges.length === 0 ? <p className="mut tiny mt-2">—</p> : (
          <div className="mt-3 flex flex-wrap gap-2">
            {badges.map((b) => (
              <span key={b.key} className="panel flex items-center gap-2 p-2 tiny">
                <span aria-hidden="true" style={{ fontSize: 18 }}>{b.icon}</span>
                <strong style={{ fontSize: 12 }}>{lang === 'ar' && b.name_ar ? b.name_ar : b.name}</strong>
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="panel mt-4 p-5">
        <h2 className="text-lg font-bold">{t(lang, 'top_scores')}</h2>
        {scores.length === 0 ? <p className="mut tiny mt-2">—</p> : (
          <table className="table mt-2"><tbody>
            {scores.map((s, i) => (
              <tr key={s.slug}>
                <td style={{ width: 30 }}>#{i + 1}</td>
                <td><Link className="navlink" href={`/games/${s.slug}`}>{s.title}</Link></td>
                <td style={{ textAlign: 'end' }}><strong>{s.score.toLocaleString('en-US')}</strong></td>
              </tr>
            ))}
          </tbody></table>
        )}
      </section>
    </div>
  );
}
