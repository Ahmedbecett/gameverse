import type { Metadata } from 'next';
import Link from 'next/link';
import { todaysChallenge } from '@/lib/challenges';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { localizedAlternates } from '@/lib/seo';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import AdSlot from '@/components/ads/AdSlot';
import ChallengeCountdown from '@/components/challenges/ChallengeCountdown';
import { originalCover } from '@/lib/cover';
import GameCover from '@/components/games/GameCover';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Daily Challenges',
    description: 'One featured game every day with a live leaderboard built from real recorded play sessions. Beat today’s top score on GameVerse.',
    alternates: await localizedAlternates('/challenges')
  };
}

export default async function ChallengesPage() {
  const { lang } = await prefs();
  const { game, yesterday, board, champion, playersToday } = await todaysChallenge();
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'nav_challenges') }]} />
      <h1 className="text-3xl font-extrabold">{t(lang, 'challenge_title')}</h1>
      <p className="mut mt-2">{t(lang, 'challenge_sub')}</p>

      {!game ? <p className="mut mt-6">No playable games yet.</p> : (
        <>
          <div className="panel glow mt-6 grid gap-6 p-6 md:grid-cols-[240px_1fr]" data-testid="challenge-today">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <GameCover src={originalCover(game.cover_image)} alt={`${game.title} cover art`} width={320} height={180}
              style={{ width: '100%', height: 135, objectFit: 'cover', borderRadius: 12, border: '1px solid var(--line)' }} />
            <div>
              <p className="mut tiny">{t(lang, 'todays_game')} · <ChallengeCountdown /></p>
              <h2 className="mt-1 text-2xl font-extrabold">{game.title}</h2>
              <p className="mut tiny mt-2">
                {board.length > 0 ? `${playersToday} ${t(lang, 'players_today')}` : t(lang, 'no_scores_today')}
              </p>
              <div className="mt-4 flex gap-2">
                <Link className="btn" href={`/play/${game.slug}`}>{t(lang, 'play_now')} ←</Link>
                <Link className="btn ghost" href={`/games/${game.slug}`}>{t(lang, 'game_details')}</Link>
              </div>
            </div>
          </div>

          <AdSlot slot="play_below" />

          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <section className="panel p-5">
              <h2 className="text-lg font-bold">{t(lang, 'daily_board')}</h2>
              <p className="mut tiny mt-1">{t(lang, 'daily_board_sub')}</p>
              {board.length === 0 ? <p className="mut tiny mt-3" data-testid="board-empty">{t(lang, 'no_scores_today')}</p> : (
                <table className="table mt-3" data-testid="board">
                  <tbody>
                    {board.map((e, i) => (
                      <tr key={i}>
                        <td style={{ width: 36 }}>{i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}</td>
                        <td><Link className="navlink" href={`/players/${encodeURIComponent(e.username)}`}>{e.username}</Link></td>
                        <td style={{ textAlign: 'end' }}><strong>{e.score.toLocaleString('en-US')}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
            <section className="panel p-5">
              <h2 className="text-lg font-bold">{t(lang, 'yesterday_winner')}</h2>
              {yesterday ? <p className="mut tiny mt-1">{yesterday.title}</p> : null}
              {champion ? (
                <p className="mt-3" data-testid="champion">
                  🏆 <strong>{champion.username}</strong> — {champion.score.toLocaleString('en-US')} {t(lang, 'points')}
                </p>
              ) : <p className="mut tiny mt-3" data-testid="champion-empty">{t(lang, 'no_winner_yesterday')}</p>}
              <h3 className="mt-6 text-sm font-bold">{t(lang, 'how_challenges_work')}</h3>
              <ul className="mut tiny mt-2 list-disc space-y-1 ps-5">
                <li>{t(lang, 'how1')}</li>
                <li>{t(lang, 'how2')}</li>
                <li>{t(lang, 'how3')}</li>
              </ul>
              <Link className="navlink tiny mt-4 inline-block" href="/leaderboards">{t(lang, 'lead_title')} →</Link>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
