import Link from 'next/link';
import { listGames, homeStats, getGame } from '@/lib/games';
import { q, one } from '@/lib/db';
import { prefs } from '@/lib/prefs';
import { currentUser } from '@/lib/auth';
import { t } from '@/lib/i18n';
import { todaysChallenge } from '@/lib/challenges';
import { listNews } from '@/lib/devstats';
import { listPublishedProducts } from '@/lib/store';
import { formatMoney } from '@/lib/money';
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
  const [top, live, downloads, originals, storeSpotlight] = await Promise.all([
    listGames({ sort: 'plays', limit: 4 }),
    listGames({ type: 'play', limit: 6 }),
    listGames({ type: 'download', limit: 6 }),
    listGames({ original: true, sort: 'plays', limit: 4 }),
    listPublishedProducts(lang).catch(() => [])
  ]);
  const [trending, news] = await Promise.all([
    listGames({ sort: 'plays', limit: 10 }),
    listNews(3)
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

  const isRtl = lang === 'ar';
  const arrow = isRtl ? '←' : '→';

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
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-5xl" style={{ lineHeight: 1.15 }}>{t(lang, 'hero_title')}</h1>
            <p className="mut mx-auto mt-3 max-w-2xl text-sm md:text-base" style={{ lineHeight: 1.6 }}>{t(lang, 'hero_sub')}</p>
          </div>
          <HeroCarousel slides={slides} browse={t(lang, 'browse_games')} isRtl={isRtl} />
          {/* AR-2 deck p1 — real stats as four cards (verified DB counters only) */}
          {stats ? (
            <div className="statgrid mt-6" data-testid="real-stats">
              {([
                [stats.games, 'stat_games', '🎮'],
                [stats.sessions, 'stat_sessions', '⚡'],
                [stats.downloads, 'stat_downloads', '⬇️'],
                [stats.users, 'stat_members', '👥']
              ] as const).map(([v, k, ic]) => (
                <div key={k} className="panel p-4 text-center">
                  <p className="text-xl font-extrabold" style={{ color: 'var(--electric)' }}>{Number(v).toLocaleString('en-US')}</p>
                  <p className="mut tiny mt-1"><span aria-hidden="true">{ic}</span> {t(lang, k)}</p>
                </div>
              ))}
            </div>
          ) : null}

          {/* AR-2 deck p1 — trending rail (most-played, real counters) */}
          {trending.length ? (
            <section className="mt-8" aria-label={t(lang, 'trending')}>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-lg font-extrabold md:text-xl">🔥 {t(lang, 'trending')}</h2>
                <Link className="navlink tiny shrink-0" href="/games?sort=plays">{t(lang, 'view_all')} {arrow}</Link>
              </div>
              <div className="rail">
                {trending.map((g) => (
                  <Link key={g.id} className="panel card-game no-underline" style={{ color: 'var(--text)' }}
                    href={g.game_type !== 'download' ? `/play/${g.slug}` : `/games/${g.slug}`}>
                    <span className="rail-thumb">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={g.cover_image} alt={`${g.title} cover art`} width={320} height={180} loading="lazy" />
                    </span>
                    <span className="flex flex-1 flex-col justify-between gap-2 p-2.5">
                      <span className="line-clamp-1 font-bold" style={{ fontSize: 13, lineHeight: 1.3 }}>{g.title}</span>
                      <span className="badge" style={{ alignSelf: 'flex-start' }}>{g.game_type !== 'download' ? t(lang, 'play_now') : t(lang, 'download')}</span>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          {/* Two promo banners — violet live / green download, like the mockup */}
          <div className="mt-6 grid gap-4 md:grid-cols-2" data-testid="home-panels">
            <div className="promo-card panel glow relative overflow-hidden p-6" style={{ background: 'linear-gradient(140deg, color-mix(in srgb, var(--violet) 30%, var(--panel)), var(--panel-2))' }}>
              <div className="promo-copy">
                <div className="flex items-start gap-4">
                  <span className="panel flex shrink-0 items-center justify-center" style={{ width: 54, height: 54, borderRadius: 14, background: 'color-mix(in srgb, var(--violet) 30%, var(--bg-soft))' }}>
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--violet)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 8h10a4 4 0 0 1 4 4v3a3 3 0 0 1-5.4 1.8L14 15h-4l-1.6 1.8A3 3 0 0 1 3 15v-3a4 4 0 0 1 4-4z" /><path d="M8.5 11v2.4M7.3 12.2h2.4" /><circle cx="16" cy="11.6" r=".9" fill="var(--violet)" /><circle cx="17.8" cy="13.4" r=".9" fill="var(--violet)" /></svg>
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-xl font-extrabold" style={{ lineHeight: 1.25 }}>{t(lang, 'live_panel')}</h2>
                    <p className="mut tiny mt-1.5" style={{ lineHeight: 1.5 }}>{t(lang, 'live_panel_sub')}</p>
                  </div>
                </div>
                <Link className="btn small mt-5" href="/games?type=play">{t(lang, 'discover_live')} {arrow}</Link>
              </div>
              {live[0] ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={live[0].cover_image} alt="" aria-hidden="true" width={320} height={180} loading="lazy" className="promo-art" />
              ) : null}
            </div>
            <div className="promo-card panel glow relative overflow-hidden p-6" style={{ background: 'linear-gradient(140deg, color-mix(in srgb, var(--green) 22%, var(--panel)), var(--panel-2))' }}>
              <div className="promo-copy">
                <div className="flex items-start gap-4">
                  <span className="panel flex shrink-0 items-center justify-center" style={{ width: 54, height: 54, borderRadius: 14, background: 'color-mix(in srgb, var(--green) 24%, var(--bg-soft))' }}>
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M4 21h16" /></svg>
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-xl font-extrabold" style={{ lineHeight: 1.25 }}>{t(lang, 'dl_panel')}</h2>
                    <p className="mut tiny mt-1.5" style={{ lineHeight: 1.5 }}>{t(lang, 'dl_panel_sub')}</p>
                  </div>
                </div>
                <Link className="btn green small mt-5" href="/downloads">{t(lang, 'discover_dl')} {arrow}</Link>
              </div>
              {dlRows[0] ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={dlRows[0].cover_image} alt="" aria-hidden="true" width={320} height={180} loading="lazy" className="promo-art" />
              ) : null}
            </div>
          </div>

          {/* AR-2 deck p1 — quick access trio: browser / download / store */}
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {([
              { href: '/games?type=play', title: t(lang, 'nav_browser'), sub: t(lang, 'trio_browser_sub'), mix: 'var(--violet)', icon: <path d="M7 8h10a4 4 0 0 1 4 4v3a3 3 0 0 1-5.4 1.8L14 15h-4l-1.6 1.8A3 3 0 0 1 3 15v-3a4 4 0 0 1 4-4z" /> },
              { href: '/downloads', title: t(lang, 'dl_panel'), sub: t(lang, 'trio_dl_sub'), mix: 'var(--green)', icon: <path d="M12 3v12M7 10l5 5 5-5M4 21h16" /> },
              { href: '/store', title: t(lang, 'nav_store'), sub: t(lang, 'trio_store_sub'), mix: 'var(--electric)', icon: <path d="M6 7h12l1.5 13h-15zM9 7a3 3 0 0 1 6 0" /> }
            ]).map((tile) => (
              <Link key={tile.href} href={tile.href} className="panel glow flex items-center gap-3.5 p-5 no-underline" style={{ color: 'var(--text)', background: `linear-gradient(140deg, color-mix(in srgb, ${tile.mix} 26%, var(--panel)), var(--panel-2))` }}>
                <span className="panel flex shrink-0 items-center justify-center" style={{ width: 46, height: 46, borderRadius: 12, background: 'color-mix(in srgb, var(--bg-soft) 70%, transparent)' }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={tile.mix} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{tile.icon}</svg>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-extrabold" style={{ fontSize: 15, lineHeight: 1.3 }}>{tile.title}</span>
                  <span className="mut tiny mt-0.5 block" style={{ lineHeight: 1.45 }}>{tile.sub}</span>
                </span>
                <span aria-hidden="true" className="mut shrink-0">{arrow}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Phase-2 hierarchy: featured spotlight (game of the day) right after the hero */}
      {gotd ? (
        <section className="mx-auto max-w-7xl px-4 pt-6" aria-label={t(lang, 'game_of_the_day')}>
          <div className="panel glow relative overflow-hidden" data-testid="gotd-banner" data-gotd-slug={gotd.slug} style={{ minHeight: 250, borderRadius: 'var(--r-lg)' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={gotd.cover_image} alt="" aria-hidden="true" width={1280} height={720}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.55 }} />
            <div className="gotd-scrim" aria-hidden="true" />
            <div className="relative flex flex-wrap items-center gap-5 p-6 md:p-8">
              <div className="min-w-0 flex-1">
                <p className="tiny font-bold uppercase" style={{ color: 'var(--electric)', letterSpacing: '.08em' }}>⭐ {t(lang, 'game_of_the_day')} — {utcToday}</p>
                <h2 className="mt-2 text-3xl font-extrabold md:text-4xl" style={{ lineHeight: 1.15 }}>{gotd.title}</h2>
                <p className="mut mt-2.5 text-sm" style={{ maxWidth: 520, lineHeight: 1.6 }}>{gotd.description}</p>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <Link className="btn green" href={`/play/${gotd.slug}`}>{t(lang, 'play_now')} {arrow}</Link>
                  <Link className="navlink tiny" href="/game-of-the-day">{t(lang, 'past_picks')} {arrow}</Link>
                  <span className="badge">{t(lang, 'next_pick_in')} {countdown}</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : null}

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
            <div key={key} className="panel flex items-center gap-3.5 p-4">
              <span aria-hidden="true" className="shrink-0 text-2xl">{icon}</span>
              <p className="text-sm font-semibold" style={{ lineHeight: 1.5 }}>{t(lang, key)}</p>
            </div>
          ))}
        </div>
      </section>

      {personal ? <PersonalizedHome data={personal} lang={lang} /> : null}

      <AdSlot slot="home_top" className="ad-space" />

      {/* Row 1 — Play Online */}
      <section className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold">{t(lang, 'live_panel')} <span className="mut tiny">(Play Online)</span></h2>
          <Link className="navlink shrink-0" href="/games?type=play">{t(lang, 'view_all')} {arrow}</Link>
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
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold">{t(lang, 'dl_panel')} <span className="mut tiny">(Download)</span></h2>
          <Link className="navlink shrink-0" href="/downloads">{t(lang, 'view_all')} {arrow}</Link>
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
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold">{t(lang, 'originals_title')} <span className="mut tiny">(Original Games)</span></h2>
          <Link className="navlink shrink-0" href="/original-games">{t(lang, 'view_all')} {arrow}</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {originals.map((g) => <GameCard key={g.id} g={g} lang={lang} />)}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link className="chip active" href="/games">{t(lang, 'all')}</Link>
          {cats.map((c) => <Link key={c.slug} className="chip" href={`/games?category=${c.slug}`}>{c.name}</Link>)}
        </div>
      </section>

      {/* Store & Membership + Official Android App Spotlight */}
      <section className="mx-auto max-w-7xl px-4 py-4" data-testid="store-home-spotlight">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold">🛒 {t(lang, 'store_title')} & {t(lang, 'membership_title')}</h2>
          <Link className="navlink shrink-0" href="/store">{t(lang, 'view_all')} {arrow}</Link>
        </div>
        {storeSpotlight.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {storeSpotlight.slice(0, 3).map((p) => (
              <Link key={p.id} href={`/store/${p.slug}`} className="panel card-game no-underline" style={{ color: 'var(--text)' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.cover_image || '/covers/fallback.svg'} alt={`${p.title} cover`} width={480} height={270} loading="lazy" style={{ width: '100%', height: 125, objectFit: 'cover', display: 'block' }} />
                <div className="flex flex-1 flex-col gap-1.5 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold" style={{ fontSize: 14 }}>{p.localized?.title ?? p.title}</span>
                    {p.discount_pct > 0 ? <span className="badge ok">-{p.discount_pct}%</span> : null}
                  </div>
                  <div className="mt-auto flex items-center justify-between pt-1">
                    <strong style={{ color: 'var(--electric)' }}>{formatMoney(p.price_cents, p.currency, lang)}</strong>
                    <span className="badge">{t(lang, 'buy_now')}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : null}
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="panel flex flex-wrap items-center justify-between gap-3 p-5" style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--violet) 22%, var(--panel)), var(--panel-2))' }}>
            <div>
              <span className="badge ok">★ PLUS & PRO</span>
              <h3 className="mt-2 font-extrabold" style={{ fontSize: 17 }}>{t(lang, 'membership_title')}</h3>
              <p className="mut tiny mt-1">{t(lang, 'benefit_no_ads')} · {t(lang, 'benefit_pro_badge')}</p>
            </div>
            <Link className="btn small" href="/membership">{t(lang, 'upgrade_membership')} {arrow}</Link>
          </div>
          <div className="panel flex flex-wrap items-center justify-between gap-3 p-5" style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--green) 18%, var(--panel)), var(--panel-2))' }}>
            <div>
              <span className="badge ok">ANDROID APK · v2.7.0</span>
              <h3 className="mt-2 font-extrabold" style={{ fontSize: 17 }}>📱 {t(lang, 'android_app_title')}</h3>
              <p className="mut tiny mt-1">{t(lang, 'android_app_sub')}</p>
            </div>
            <a className="btn green small no-underline" href="/dl/gameverse-2.7.0.apk" download="gameverse-2.7.0.apk">
              ⬇ {t(lang, 'android_app_btn')}
            </a>
          </div>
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

      {/* AR-2 deck p1 — latest news strip (real editorial rows) */}
      {news.length ? (
        <section className="mx-auto max-w-7xl px-4 py-4" aria-label={t(lang, 'latest_news')}>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold md:text-xl">📰 {t(lang, 'latest_news')}</h2>
            <Link className="navlink tiny shrink-0" href="/news">{t(lang, 'view_all')} {arrow}</Link>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {news.map((n) => (
              <Link key={n.id} className="panel no-underline p-4" style={{ color: 'var(--text)' }} href={n.slug ? `/news/${n.slug}` : '/news'}>
                <p className="mut tiny">{new Date(n.created_at).toLocaleDateString(lang === 'ar' ? 'ar-DZ' : lang === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                <p className="mt-1 font-bold" style={{ fontSize: 14 }}>{(n as unknown as Record<string, string>)[`title_${lang}`] ?? n.title_en}</p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* R116: deterministic daily pick + the studio's curated set */}
      {picks.length ? (
        <section className="mx-auto max-w-7xl px-4 py-6" data-testid="editors-picks">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold">🏅 {t(lang, 'editors_picks')}</h2>
            <Link className="navlink tiny shrink-0" href="/collections/editors-picks">{t(lang, 'collections_title')} {arrow}</Link>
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
