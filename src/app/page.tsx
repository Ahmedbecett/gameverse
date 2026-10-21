import Link from 'next/link';
import { listGames, homeStats } from '@/lib/games';
import { q } from '@/lib/db';
import { prefs } from '@/lib/prefs';
import { currentUser } from '@/lib/auth';
import { t } from '@/lib/i18n';
import GameCard from '@/components/games/GameCard';
import AdSlot from '@/components/ads/AdSlot';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const { lang } = await prefs();
  const user = await currentUser();
  const [featured, newest, live, downloads, cats] = await Promise.all([
    listGames({ sort: 'plays', limit: 6 }),
    listGames({ sort: 'new', limit: 4 }),
    listGames({ type: 'play', limit: 4 }),
    listGames({ type: 'download', limit: 4 }),
    q<{ name: string; slug: string }>(`SELECT name, slug FROM gameverse.categories ORDER BY name`)
  ]);
  const stats = await homeStats();
  return (
    <>
      <section className="hero-bg">
        <div className="mx-auto max-w-7xl px-4 py-14 md:py-16">
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight">{t(lang, 'welcome')}</h1>
          <p className="mt-3 text-lg font-semibold" style={{ color: 'var(--electric)' }}>{t(lang, 'hero_sub2')}</p>
          <p className="mut mt-1 max-w-2xl">{t(lang, 'hero_sub3')}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link className="btn" href="/games?type=play">{t(lang, 'play_now')}</Link>
            <Link className="btn ghost" href="/games">{t(lang, 'browse_games')}</Link>
          </div>
          <p className="mut tiny mt-6" data-testid="real-stats">
            {stats?.games} games · {stats?.sessions} {t(lang, 'play_sessions')} · {stats?.downloads} downloads
          </p>

          <div className="mt-8 grid gap-4 md:grid-cols-2" data-testid="home-panels">
            <div className="panel glow p-6" style={{ background: 'linear-gradient(140deg, color-mix(in srgb, var(--violet) 26%, var(--panel)), var(--panel-2))' }}>
              <h2 className="text-xl font-extrabold">{t(lang, 'live_panel')}</h2>
              <p className="mut tiny mt-1">{t(lang, 'live_panel_sub')}</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {live.slice(0, 2).map((g) => (
                  <Link key={g.id} className="panel p-3 no-underline" href={`/play/${g.slug}`} style={{ color: 'var(--text)' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={g.cover_image} alt={`${g.title} cover art`} width={320} height={180} loading="lazy" style={{ width: '100%', height: 84, objectFit: 'cover', borderRadius: 8 }} />
                    <p className="mt-2 font-bold" style={{ fontSize: 13 }}>{g.title}</p>
                  </Link>
                ))}
              </div>
              <Link className="btn small mt-4" href="/games?type=play">{t(lang, 'discover_live')} ←</Link>
            </div>
            <div className="panel glow p-6" style={{ background: 'linear-gradient(140deg, color-mix(in srgb, var(--green) 20%, var(--panel)), var(--panel-2))' }}>
              <h2 className="text-xl font-extrabold">{t(lang, 'dl_panel')}</h2>
              <p className="mut tiny mt-1">{t(lang, 'dl_panel_sub')}</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {downloads.slice(0, 2).map((g) => (
                  <Link key={g.id} className="panel p-3 no-underline" href={`/games/${g.slug}`} style={{ color: 'var(--text)' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={g.cover_image} alt={`${g.title} cover art`} width={320} height={180} loading="lazy" style={{ width: '100%', height: 84, objectFit: 'cover', borderRadius: 8 }} />
                    <p className="mt-2 font-bold" style={{ fontSize: 13 }}>{g.title}</p>
                  </Link>
                ))}
              </div>
              <Link className="btn green small mt-4" href="/downloads">{t(lang, 'discover_dl')} ←</Link>
            </div>
          </div>
        </div>
      </section>

      <AdSlot slot="home_top" />

      <section className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">{t(lang, 'featured')}</h2>
          <Link className="navlink" href="/games">{t(lang, 'view_all')} →</Link>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="chip active" href="/games">{t(lang, 'all')}</Link>
          {cats.map((c) => <Link key={c.slug} className="chip" href={`/games?category=${c.slug}`}>{c.name}</Link>)}
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((g) => <GameCard key={g.id} g={g} lang={lang} />)}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">{t(lang, 'latest_games')}</h2>
          <Link className="navlink" href="/games?sort=new">{t(lang, 'view_all')} →</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {newest.map((g) => <GameCard key={g.id} g={g} lang={lang} />)}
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
    </>
  );
}
