import Link from 'next/link';
import { listGames, homeStats, getGame } from '@/lib/games';
import { q, one } from '@/lib/db';
import { prefs } from '@/lib/prefs';
import { currentUser } from '@/lib/auth';
import { t } from '@/lib/i18n';
import { todaysChallenge } from '@/lib/challenges';
import { gameOfDay, utcDayStr, untilNextUtcDay, getCollection, collectionItems } from '@/lib/collections';
import GameCard from '@/components/games/GameCard';
import { personalizedHome } from '@/lib/personalized';
import { PersonalizedHome } from '@/components/games/PersonalizedSections';
import AdSlot from '@/components/ads/AdSlot';
import HeroCarousel, { type Slide } from '@/components/layout/HeroCarousel';

export const dynamic = 'force-dynamic';

/* Home follows the owner mockup: hero carousel, two promo banners (live / download),
   three quick tiles, then the three library rows (Play Online / Download / Originals). */
export default async function Home() {
  const { lang } = await prefs();
  const user = await currentUser();
  const [top, live, downloads, originals] = await Promise.all([
    listGames({ sort: 'plays', limit: 4 }),
    listGames({ type: 'play', limit: 6 }),
    listGames({ type: 'download', limit: 6 }),
    listGames({ type: 'play', sort: 'plays', limit: 4 })
  ]);
  const both = await listGames({ type: 'both', limit: 6 });
  let dlRows = [...downloads, ...both.filter((b) => !downloads.some((d) => d.id === b.id))].slice(0, 6);
  // Flagship open-source title always featured in the home download row (curated, real row).
  const flagship = await getGame('mindustry');
  if (flagship && !dlRows.some((g) => g.id === flagship.id)) dlRows[dlRows.length - 1] = flagship;
  const cats = await q<{ name: string; slug: string }>(`SELECT name, slug FROM gameverse.categories ORDER BY name LIMIT 8`);
  const stats = await homeStats();
  const [challenge, devStats] = await Promise.all([
    todaysChallenge(),
    one<{ studios: string; published: string }>(
      `SELECT (SELECT count(*) FROM gameverse.dev_studios)::text AS studios,
              (SELECT count(*) FROM gameverse.dev_submissions WHERE status='published')::text AS published`)
  ]);
  /* R116: daily pick + curated picks row */
  const utcToday = utcDayStr();
  const countdown = untilNextUtcDay();
  const [gotd, picksColl] = await Promise.all([gameOfDay(utcToday), getCollection('editors-picks', lang)]);
  const picks = picksColl && picksColl.active ? await collectionItems(picksColl.id) : [];
  const personal = user ? await personalizedHome(user.id).catch(() => null) : null;

  const slides: Slide[] = [
    { title: t(lang, 'welcome'), sub: t(lang, 'hero_sub2'), cover: top[0]?.cover_image ?? live[0]?.cover_image ?? '', href: '/games', cta: t(lang, 'start_now') },
    ...top.map((g) => ({
      title: g.title,
      sub: g.description,
      cover: g.cover_image,
      href: g.game_type !== 'download' ? `/play/${g.slug}` : `/games/${g.slug}`,
      cta: g.game_type !== 'download' ? t(lang, 'play_now') : t(lang, 'download')
    }))
  ];

  return (
    <>
      <section className="hero-bg">
        <div className="mx-auto max-w-7xl px-4 py-10 md:py-14">
          {/* Blueprint deck (slides 1+4) — hero header */}
          <div className="mb-8 text-center">
            <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--brand)' }}>
              {t(lang, 'hero_eyebrow')}
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-5xl">{t(lang, 'hero_title')}</h1>
            <p className="mut mx-auto mt-3 max-w-2xl text-sm md:text-base">{t(lang, 'hero_sub')}</p>
          </div>
          <HeroCarousel slides={slides} browse={t(lang, 'browse_games')} />
          <p className="mut tiny mt-4" data-testid="real-stats">
            {stats?.games} games · {stats?.sessions} {t(lang, 'play_sessions')} · {stats?.downloads} downloads
          </p>

          {/* Two promo banners — violet live / green download, like the mockup */}
          <div className="mt-6 grid gap-4 md:grid-cols-2" data-testid="home-panels">
            <div className="panel glow relative overflow-hidden p-6" style={{ background: 'linear-gradient(140deg, color-mix(in srgb, var(--violet) 30%, var(--panel)), var(--panel-2))' }}>
              <div className="flex items-center gap-4">
                <span className="panel flex items-center justify-center" style={{ width: 54, height: 54, borderRadius: 14, background: 'color-mix(in srgb, var(--violet) 30%, var(--bg-soft))' }}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--violet)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 8h10a4 4 0 0 1 4 4v3a3 3 0 0 1-5.4 1.8L14 15h-4l-1.6 1.8A3 3 0 0 1 3 15v-3a4 4 0 0 1 4-4z" /><path d="M8.5 11v2.4M7.3 12.2h2.4" /><circle cx="16" cy="11.6" r=".9" fill="var(--violet)" /><circle cx="17.8" cy="13.4" r=".9" fill="var(--violet)" /></svg>
                </span>
                <div className="flex-1">
                  <h2 className="text-xl font-extrabold">{t(lang, 'live_panel')}</h2>
                  <p className="mut tiny mt-1">{t(lang, 'live_panel_sub')}</p>
                </div>
              </div>
              <Link className="btn small mt-4" href="/games?type=play">{t(lang, 'discover_live')} ←</Link>
              {live[0] ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={live[0].cover_image} alt={`${live[0].title} cover art`} width={320} height={180} loading="lazy"
                  style={{ position: 'absolute', insetInlineEnd: -30, bottom: -18, width: 190, height: 108, objectFit: 'cover', borderRadius: 14, border: '1px solid var(--line)', opacity: .85, transform: 'rotate(-4deg)' }} />
              ) : null}
            </div>
            <div className="panel glow relative overflow-hidden p-6" style={{ background: 'linear-gradient(140deg, color-mix(in srgb, var(--green) 22%, var(--panel)), var(--panel-2))' }}>
              <div className="flex items-center gap-4">
                <span className="panel flex items-center justify-center" style={{ width: 54, height: 54, borderRadius: 14, background: 'color-mix(in srgb, var(--green) 24%, var(--bg-soft))' }}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M4 21h16" /></svg>
                </span>
                <div className="flex-1">
                  <h2 className="text-xl font-extrabold">{t(lang, 'dl_panel')}</h2>
                  <p className="mut tiny mt-1">{t(lang, 'dl_panel_sub')}</p>
                </div>
              </div>
              <Link className="btn green small mt-4" href="/downloads">{t(lang, 'discover_dl')} ←</Link>
              {dlRows[0] ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={dlRows[0].cover_image} alt={`${dlRows[0].title} cover art`} width={320} height={180} loading="lazy"
                  style={{ position: 'absolute', insetInlineEnd: -30, bottom: -18, width: 190, height: 108, objectFit: 'cover', borderRadius: 14, border: '1px solid var(--line)', opacity: .85, transform: 'rotate(-4deg)' }} />
              ) : null}
            </div>
          </div>

          {/* Three quick tiles */}
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {([
              { href: '/original-games', title: t(lang, 'originals_title'), sub: t(lang, 'tile_originals_sub'), icon: <path d="M8 6l-5 6 5 6M16 6l5 6-5 6M13 4l-2 16" /> },
              { href: '/games?sort=plays', title: t(lang, 'featured'), sub: t(lang, 'tile_featured_sub'), icon: <path d="M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.1L12 17l-5.6 3 1.2-6.1L3 9.6l6.3-.8z" /> },
              { href: '/games?sort=new', title: t(lang, 'latest_games'), sub: t(lang, 'tile_latest_sub'), icon: <path d="M13 2 4 14h6l-1 8 9-12h-6z" /> }
            ]).map((tile) => (
              <Link key={tile.href} href={tile.href} className="panel no-underline p-4" style={{ color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className="panel flex items-center justify-center" style={{ width: 44, height: 44, borderRadius: 12, background: 'color-mix(in srgb, var(--electric) 18%, var(--bg-soft))' }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--electric)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{tile.icon}</svg>
                </span>
                <span className="flex-1">
                  <span className="block font-bold" style={{ fontSize: 14 }}>{tile.title}</span>
                  <span className="mut tiny">{tile.sub}</span>
                </span>
                <span aria-hidden="true" className="mut">←</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Blueprint deck (slide 3) — platform features band */}
      <section className="mx-auto max-w-7xl px-4 py-8" aria-label={t(lang, 'feat_title')}>
        <h2 className="mb-4 text-xl font-extrabold">{t(lang, 'feat_title')}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(
            [
              ['feat_games', '🎮'],
              ['feat_store', '🛒'],
              ['feat_cross', '📱'],
              ['feat_community', '👥'],
              ['feat_ads', '📣'],
              ['feat_langs', '🌐']
            ] as const
          ).map(([key, icon]) => (
            <div key={key} className="panel flex items-start gap-3 p-4">
              <span aria-hidden="true" className="text-2xl">{icon}</span>
              <p className="text-sm font-semibold">{t(lang, key)}</p>
            </div>
          ))}
        </div>
      </section>

      {personal ? <PersonalizedHome data={personal} lang={lang} /> : null}

      <AdSlot slot="home_top" />

      {/* Row 1 — Play Online */}
      <section className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">{t(lang, 'live_panel')} <span className="mut tiny">(Play Online)</span></h2>
          <Link className="navlink" href="/games?type=play">{t(lang, 'view_all')} →</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-6">
          {live.map((g) => (
            <Link key={g.id} className="panel card-game no-underline" style={{ color: 'var(--text)' }} href={g.game_type !== 'download' ? `/play/${g.slug}` : `/games/${g.slug}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={g.cover_image} alt={`${g.title} cover art`} width={320} height={180} loading="lazy" style={{ width: '100%', height: 96, objectFit: 'cover', display: 'block' }} />
              <span className="flex flex-col gap-1 p-3">
                <span className="font-bold" style={{ fontSize: 13 }}>{g.title}</span>
                <span className="badge" style={{ alignSelf: 'flex-start' }}>{g.category_name ?? t(lang, 'live_tag')}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Row 2 — Download games */}
      <section className="mx-auto max-w-7xl px-4 py-4">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">{t(lang, 'dl_panel')} <span className="mut tiny">(Download)</span></h2>
          <Link className="navlink" href="/downloads">{t(lang, 'view_all')} →</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-6">
          {dlRows.map((g) => (
            <Link key={g.id} className="panel card-game no-underline" style={{ color: 'var(--text)' }} href={`/games/${g.slug}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={g.cover_image} alt={`${g.title} cover art`} width={320} height={180} loading="lazy" style={{ width: '100%', height: 96, objectFit: 'cover', display: 'block' }} />
              <span className="flex flex-col gap-1 p-3">
                <span className="font-bold" style={{ fontSize: 13 }}>{g.title}</span>
                <span className="flex flex-wrap gap-1">{g.platforms.slice(0, 2).map((p) => <span key={p} className="badge">{p}</span>)}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Row 3 — Originals */}
      <section className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">{t(lang, 'originals_title')} <span className="mut tiny">(Original Games)</span></h2>
          <Link className="navlink" href="/original-games">{t(lang, 'view_all')} →</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {originals.map((g) => <GameCard key={g.id} g={g} lang={lang} />)}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link className="chip active" href="/games">{t(lang, 'all')}</Link>
          {cats.map((c) => <Link key={c.slug} className="chip" href={`/games?category=${c.slug}`}>{c.name}</Link>)}
        </div>
      </section>

      {/* Daily challenge + developer portal — both panels show real recorded data only */}
      <section className="mx-auto max-w-7xl px-4 py-4">
        <div className="grid gap-4 md:grid-cols-2">
          {challenge.game ? (
            <Link href="/challenges" className="panel no-underline p-5" data-testid="challenge-panel" style={{ color: 'var(--text)', background: 'linear-gradient(140deg, color-mix(in srgb, var(--electric) 24%, var(--panel)), var(--panel-2))' }}>
              <p className="mut tiny">{t(lang, 'challenge_title')} · {t(lang, 'todays_game')}</p>
              <p className="mt-1 text-xl font-extrabold">🎯 {challenge.game.title}</p>
              <p className="mut tiny mt-2">
                {challenge.board.length > 0
                  ? `${t(lang, 'daily_top')}: ${challenge.board[0].username} — ${challenge.board[0].score.toLocaleString('en-US')} ${t(lang, 'points')}`
                  : t(lang, 'no_scores_today')}
              </p>
            </Link>
          ) : null}
          <Link href="/developers" className="panel no-underline p-5" data-testid="dev-panel" style={{ color: 'var(--text)', background: 'linear-gradient(140deg, color-mix(in srgb, var(--violet) 26%, var(--panel)), var(--panel-2))' }}>
            <p className="mut tiny">{t(lang, 'dev_portal_title')}</p>
            <p className="mt-1 text-xl font-extrabold">🚀 {t(lang, 'dev_panel_cta')}</p>
            <p className="mut tiny mt-2" data-testid="dev-panel-stats">
              {devStats ? `${devStats.studios} ${t(lang, 'studios_registered')} · ${devStats.published} ${t(lang, 'community_games_live')}` : ''}
            </p>
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8">
        <div className="panel glow flex flex-wrap items-center justify-between gap-4 p-6" data-testid="community-banner"
          style={{ background: 'linear-gradient(120deg, color-mix(in srgb, var(--violet) 30%, var(--panel)), color-mix(in srgb, var(--electric) 22%, var(--panel-2)))' }}>
          <div>
            <h2 className="text-xl font-extrabold">{t(lang, 'community_title')}</h2>
            <p className="mut tiny mt-1">{t(lang, 'community_sub')}</p>
          </div>
          {user
            ? <Link className="btn green" href="/profile">{t(lang, 'nav_profile')}</Link>
            : <Link className="btn" href="/login">{t(lang, 'create_account')}</Link>}
        </div>
      </section>

      {/* R116: deterministic daily pick + the studio's curated set */}
      {gotd ? (
        <section className="mx-auto max-w-7xl px-4 pb-4">
          <div className="panel glow relative overflow-hidden" data-testid="gotd-banner" data-gotd-slug={gotd.slug} style={{ minHeight: 190 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={gotd.cover_image} alt={`${gotd.title} cover art`} width={1280} height={720}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.5 }} />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, color-mix(in srgb, var(--bg) 88%, transparent) 34%, transparent)' }} />
            <div className="relative flex flex-wrap items-center gap-5 p-6">
              <div className="flex-1" style={{ minWidth: 240 }}>
                <p className="tiny" style={{ color: 'var(--electric)' }}>⭐ {t(lang, 'game_of_the_day')} — {utcToday}</p>
                <h2 className="mt-1 text-2xl font-extrabold">{gotd.title}</h2>
                <p className="mut tiny mt-2" style={{ maxWidth: 480 }}>{gotd.description}</p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <Link className="btn green" href={`/play/${gotd.slug}`}>{t(lang, 'play_now')} ←</Link>
                  <Link className="navlink tiny" href="/game-of-the-day">{t(lang, 'past_picks')} →</Link>
                  <span className="badge">{t(lang, 'next_pick_in')} {countdown}</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {picks.length ? (
        <section className="mx-auto max-w-7xl px-4 py-6" data-testid="editors-picks">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold">🏅 {t(lang, 'editors_picks')}</h2>
            <Link className="navlink tiny" href="/collections/editors-picks">{t(lang, 'collections_title')} →</Link>
          </div>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {picks.slice(0, 4).map((it) => (
              <article key={it.game.slug} className="panel card-game">
                <Link href={`/games/${it.game.slug}`} aria-label={it.game.title}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={it.game.cover_image} alt={`${it.game.title} cover art`} width={640} height={360} loading="lazy"
                    style={{ width: '100%', height: 120, objectFit: 'cover', display: 'block' }} />
                </Link>
                <div className="p-3">
                  <h3 className="font-bold" style={{ fontSize: 14 }}>{it.game.title}</h3>
                  <p className="mut tiny mt-1" data-testid="pick-note" style={{ minHeight: 30 }}>{it.note}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
