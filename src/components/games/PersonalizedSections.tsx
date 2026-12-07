import GameCover from '@/components/games/GameCover';
import Link from 'next/link';
import GameCard from './GameCard';
import { t, type Lang } from '@/lib/i18n';
import { originalCover } from '@/lib/cover';
import {
  formatPlayedTime,
  type ContinueGame,
  type PersonalizedData,
  type RecommendedGame
} from '@/lib/personalized';

function dateLabel(value: string, lang: Lang): string {
  try {
    return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value));
  } catch {
    return new Date(value).toISOString().slice(0, 10);
  }
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="panel p-3" style={{ background: 'color-mix(in srgb, var(--bg-soft) 72%, transparent)' }}>
      <strong className="block" style={{ fontSize: 20 }}>{value}</strong>
      <span className="mut tiny">{label}</span>
    </div>
  );
}

function Stats({ data, lang, compact = false }: { data: PersonalizedData; lang: Lang; compact?: boolean }) {
  const s = data.stats;
  const items = [
    [t(lang, 'sessions_played'), s.sessions],
    [t(lang, 'games_played'), s.games],
    [t(lang, 'play_time'), formatPlayedTime(Number(s.seconds))],
    [t(lang, 'best_score'), Number(s.best_score).toLocaleString('en-US')],
    [t(lang, 'favorites'), s.favorites],
    [t(lang, 'reviews_written'), s.reviews],
    [t(lang, 'download_history'), s.downloads]
  ] as const;
  return (
    <div className={`grid gap-3 ${compact ? 'sm:grid-cols-4' : 'sm:grid-cols-4 xl:grid-cols-7'}`} data-testid="for-you-stats">
      {(compact ? items.slice(0, 4) : items).map(([label, value]) => <Stat key={label} label={label} value={value} />)}
    </div>
  );
}

function ContinueCard({ game, lang }: { game: ContinueGame; lang: Lang }) {
  return (
    <article className="panel card-game overflow-hidden" data-testid="continue-card">
      <Link href={`/play/${game.slug}`} aria-label={`${t(lang, 'continue_playing')}: ${game.title}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <GameCover src={originalCover(game.cover_image)} alt={`${game.title} cover art`} width={640} height={360} loading="lazy" style={{ width: '100%', height: 132, objectFit: 'cover', display: 'block' }} />
      </Link>
      <div className="flex flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold" style={{ fontSize: 15 }}>{game.title}</h3>
          {game.category_name ? <span className="badge">{game.category_name}</span> : null}
        </div>
        <p className="mut tiny" style={{ margin: 0 }}>
          {t(lang, 'last_played')}: {dateLabel(game.last_played_at, lang)} · {game.user_sessions} {t(lang, 'your_sessions')}
        </p>
        <div className="flex flex-wrap gap-1">
          <span className="badge ok">{t(lang, 'best_score')}: {game.best_score == null ? '—' : Number(game.best_score).toLocaleString('en-US')}</span>
          <span className="badge">{formatPlayedTime(Number(game.total_seconds))}</span>
        </div>
        <Link className="btn small green mt-auto" href={`/play/${game.slug}`}>{t(lang, 'play_now')} ←</Link>
      </div>
    </article>
  );
}

function reason(game: RecommendedGame, lang: Lang): string {
  if (Number(game.affinity) > 0 && game.category_name) {
    return t(lang, 'because_category').replace('{category}', game.category_name);
  }
  return t(lang, 'popular_pick');
}

function Empty({ text }: { text: string }) {
  return <div className="panel mut tiny p-5" style={{ textAlign: 'center' }}>{text}</div>;
}

export function PersonalizedHome({ data, lang }: { data: PersonalizedData; lang: Lang }) {
  const lead = data.continuePlaying.slice(0, 4);
  return (
    <section className="mx-auto max-w-7xl px-4 py-8" data-testid="for-you-home">
      <div className="panel glow p-5 md:p-6" style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--violet) 20%, var(--panel)), color-mix(in srgb, var(--electric) 12%, var(--panel-2)))' }}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div style={{ maxWidth: 720 }}>
            <p className="tiny" style={{ color: 'var(--electric)', fontWeight: 800 }}>✦ {t(lang, 'nav_for_you')}</p>
            <h2 className="mt-1 text-2xl font-extrabold">{t(lang, 'for_you_title')}</h2>
            <p className="mut tiny mt-2" style={{ lineHeight: 1.7 }}>{t(lang, 'for_you_sub')}</p>
          </div>
          <Link className="btn" href="/for-you">{t(lang, 'open_for_you')} →</Link>
        </div>
        <div className="mt-5"><Stats data={data} lang={lang} compact /></div>
        <h3 className="mt-6 font-extrabold">{lead.length ? t(lang, 'continue_playing') : t(lang, 'recommended_next')}</h3>
        {lead.length ? (
          <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {lead.map((g) => <ContinueCard key={g.id} game={g} lang={lang} />)}
          </div>
        ) : data.recommendations.length ? (
          <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {data.recommendations.slice(0, 4).map((g) => <GameCard key={g.id} g={g} lang={lang} />)}
          </div>
        ) : <div className="mt-3"><Empty text={t(lang, 'recommendations_learn')} /></div>}
      </div>
    </section>
  );
}

export function ForYouDashboard({ data, lang }: { data: PersonalizedData; lang: Lang }) {
  return (
    <div className="flex flex-col gap-8" data-testid="for-you-dashboard">
      <section>
        <h2 className="text-xl font-extrabold">{t(lang, 'personal_stats')}</h2>
        <div className="mt-3"><Stats data={data} lang={lang} /></div>
        {data.topCategories.length ? (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="mut tiny" style={{ fontWeight: 700 }}>{t(lang, 'top_categories')}:</span>
            {data.topCategories.map((c) => (
              <Link key={c.slug} className="chip" href={`/games/category/${c.slug}`}>{c.name} · {c.games}</Link>
            ))}
          </div>
        ) : <p className="mut tiny mt-3">{t(lang, 'recommendations_learn')}</p>}
      </section>

      <section data-testid="for-you-continue">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold">▶ {t(lang, 'continue_playing')}</h2>
            <p className="mut tiny mt-1">{t(lang, 'continue_sub')}</p>
          </div>
          <Link className="navlink tiny" href="/profile#history">{t(lang, 'play_history')} →</Link>
        </div>
        {data.continuePlaying.length ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {data.continuePlaying.map((g) => <ContinueCard key={g.id} game={g} lang={lang} />)}
          </div>
        ) : <div className="mt-4"><Empty text={t(lang, 'empty_continue')} /></div>}
      </section>

      <section data-testid="for-you-recommendations">
        <h2 className="text-xl font-extrabold">✦ {t(lang, 'recommended_next')}</h2>
        <p className="mut tiny mt-1">{t(lang, 'recommended_sub')}</p>
        {data.recommendations.length ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {data.recommendations.map((g) => (
              <div key={g.id} className="flex flex-col gap-2">
                <span className="badge ok" style={{ alignSelf: 'flex-start' }}>{reason(g, lang)}</span>
                <GameCard g={g} lang={lang} />
              </div>
            ))}
          </div>
        ) : <div className="mt-4"><Empty text={t(lang, 'empty_results')} /></div>}
      </section>

      <section data-testid="for-you-backlog">
        <h2 className="text-xl font-extrabold">♥ {t(lang, 'backlog_title')}</h2>
        <p className="mut tiny mt-1">{t(lang, 'backlog_sub')}</p>
        {data.backlog.length ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {data.backlog.map((g) => <GameCard key={g.id} g={g} lang={lang} />)}
          </div>
        ) : <div className="mt-4"><Empty text={t(lang, 'empty_backlog')} /></div>}
      </section>
    </div>
  );
}
