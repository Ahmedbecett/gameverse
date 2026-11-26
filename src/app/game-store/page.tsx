import type { Metadata } from 'next';
import GameCover from '@/components/games/GameCover';
import Link from 'next/link';
import { listCategories, listGames, storeCounts, type GameRow } from '@/lib/games';
import { prefs } from '@/lib/prefs';
import { t, type Lang } from '@/lib/i18n';
import { localizedAlternates, site } from '@/lib/seo';
import { originalCover } from '@/lib/cover';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import GameCard from '@/components/games/GameCard';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Game Store — Play Online & Download PC/Android | GameVerse',
    description: 'A curated store of real GameVerse games: instant browser play, verified Windows and Android downloads, categories, ratings and official sources.',
    alternates: await localizedAlternates('/game-store'),
    openGraph: {
      title: 'GameVerse Game Store',
      description: 'Real games, glowing shelves, instant play and official downloads.',
      images: [`${site.url}/marketing/game-store-hero.png`]
    }
  };
}

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const TABS = ['all', 'online', 'download', 'android', 'pc'] as const;
type Tab = typeof TABS[number];

function inTab(g: GameRow, tab: Tab): boolean {
  if (tab === 'online') return g.game_type !== 'download';
  if (tab === 'download') return g.game_type !== 'play';
  if (tab === 'android') return g.platforms.includes('Android');
  if (tab === 'pc') return g.platforms.some((p) => ['Windows', 'macOS', 'Linux'].includes(p));
  return true;
}

export default async function GameStorePage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const { lang } = await prefs();
  const tabParam = one(sp.tab);
  const tab: Tab = TABS.includes(tabParam as Tab) ? tabParam as Tab : 'all';
  const category = one(sp.category).slice(0, 60);
  const sort = ['plays', 'rating'].includes(one(sp.sort)) ? one(sp.sort) : 'new';
  const q = one(sp.q).trim().slice(0, 80);

  const [all, categories, counts] = await Promise.all([
    listGames({ q: q || undefined, category: category || undefined, sort: sort === 'new' ? undefined : sort, limit: 48 }),
    listCategories(),
    storeCounts()
  ]);
  const rows = all.filter((g) => inTab(g, tab));
  const featured = all.slice().sort((a, b) => Number(b.play_count ?? 0) - Number(a.play_count ?? 0))[0];
  const stats = counts ?? { games: String(all.length), playable: '0', downloadable: '0', android: '0', pc: '0' };

  const href = (next: Partial<{ tab: Tab; category: string; sort: string }>) => {
    const p = new URLSearchParams();
    const t2 = next.tab ?? tab;
    const c2 = next.category !== undefined ? next.category : category;
    const s2 = next.sort ?? sort;
    const q2 = q;
    if (t2 !== 'all') p.set('tab', t2);
    if (c2) p.set('category', c2);
    if (s2 !== 'new') p.set('sort', s2);
    if (q2) p.set('q', q2);
    return `/game-store${p.toString() ? `?${p.toString()}` : ''}`;
  };

  const tabLabel: Record<Tab, string> = {
    all: t(lang, 'game_store_all'),
    online: t(lang, 'game_store_online'),
    download: t(lang, 'game_store_download'),
    android: t(lang, 'game_store_android'),
    pc: t(lang, 'game_store_pc')
  };
  const tabCount: Record<Tab, string> = {
    all: stats.games,
    online: stats.playable,
    download: stats.downloadable,
    android: stats.android,
    pc: stats.pc
  };

  return (
    <div className="pb-12" data-testid="game-store-page">
      <section className="store-hero" aria-labelledby="store-title">
        <div className="mx-auto max-w-7xl px-4 py-12 md:py-16">
          <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'nav_game_store') }]} />
          <div className="mt-6 max-w-2xl">
            <span className="store-eyebrow">{t(lang, 'game_store_eyebrow')}</span>
            <h1 id="store-title" className="mt-4 text-3xl font-extrabold leading-tight md:text-5xl store-title-glow">
              {t(lang, 'game_store_title')}
            </h1>
            <p className="mut store-sub mt-4">{t(lang, 'game_store_sub')}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link className="btn btn-brand" href="#shelf">{t(lang, 'game_store_explore')}</Link>
              <Link className="btn ghost" href="/games?type=play">{t(lang, 'game_store_live_cta')}</Link>
            </div>
            <div className="mt-7 flex flex-wrap gap-2">
              <span className="store-stat" data-testid="store-total">◆ {stats.games} {t(lang, 'game_store_count')}</span>
              <span className="store-stat">▶ {stats.playable} {t(lang, 'game_store_live_count')}</span>
              <span className="store-stat">↓ {stats.downloadable} {t(lang, 'game_store_dl_count')}</span>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4">
        {featured && tab === 'all' && !q && !category ? (
          <section className="store-featured mt-8" data-testid="game-store-featured">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <GameCover src={originalCover(featured.cover_image)} alt="" aria-hidden="true" className="store-featured-art" loading="lazy" />
            <div className="store-featured-body">
              <span className="store-eyebrow">{t(lang, 'game_store_featured')}</span>
              <h2 className="mt-2 text-2xl font-extrabold">{featured.title}</h2>
              <p className="mut store-desc mt-2">{featured.description}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="badge ok">★ {Number(featured.play_count ?? 0).toLocaleString('en-US')} {t(lang, 'play_sessions')}</span>
                {featured.category_name ? <span className="badge">{featured.category_name}</span> : null}
                {featured.platforms.slice(0, 3).map((p) => <span key={p} className="badge">{p}</span>)}
              </div>
              <Link className="btn small mt-4" href={featured.game_type === 'download' ? `/games/${featured.slug}` : `/play/${featured.slug}`}>
                {featured.game_type === 'download' ? t(lang, 'download') : t(lang, 'play_now')}
              </Link>
            </div>
          </section>
        ) : null}

        <section id="shelf" className="mt-10 scroll-mt-20" aria-label={t(lang, 'nav_game_store')}>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="store-section-title font-extrabold">{t(lang, 'nav_game_store')}</h2>
              <p className="mut store-desc mt-1">{rows.length} {t(lang, 'results_count')} · {t(lang, 'game_store_count')}</p>
            </div>
            <form role="search" action="/game-store" method="get" className="flex flex-wrap gap-2">
              {tab !== 'all' ? <input type="hidden" name="tab" value={tab} /> : null}
              {category ? <input type="hidden" name="category" value={category} /> : null}
              {sort !== 'new' ? <input type="hidden" name="sort" value={sort} /> : null}
              <input className="input" style={{ maxWidth: 260 }} name="q" defaultValue={q} placeholder={t(lang, 'game_store_search')} aria-label={t(lang, 'game_store_search')} />
              <button className="btn small" type="submit">{t(lang, 'search_title')}</button>
            </form>
          </div>

          <div className="mt-5 flex flex-wrap gap-2" data-testid="game-store-tabs">
            {TABS.map((item) => (
              <Link key={item} className={`chip ${tab === item ? 'active' : ''}`} href={href({ tab: item })} aria-current={tab === item ? 'page' : undefined}>
                {tabLabel[item]} <span className="mut">({tabCount[item]})</span>
              </Link>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Link className={`chip ${!category ? 'active' : ''}`} href={href({ category: '' })}>{t(lang, 'chip_all')}</Link>
            {categories.map((c) => (
              <Link key={c.slug} className={`chip ${category === c.slug ? 'active' : ''}`} href={href({ category: c.slug === category ? '' : c.slug })}>{c.name}</Link>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="Sort">
            <span className="mut tiny">{t(lang, 'sort_label')}:</span>
            {([['new', 'game_store_sort_new'], ['plays', 'game_store_sort_plays'], ['rating', 'game_store_sort_rating']] as const).map(([value, key]) => (
              <Link key={value} className={`chip ${sort === value ? 'active' : ''}`} href={href({ sort: value })}>{t(lang, key)}</Link>
            ))}
          </div>

          {rows.length === 0 ? (
            <p className="panel mut mt-8 p-6" data-testid="game-store-empty">{t(lang, 'game_store_empty')}</p>
          ) : (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="game-store-grid">
              {rows.map((g) => (
                <div key={g.id} className="store-card-glow">
                  <GameCard g={g} lang={lang as Lang} />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel store-premium mt-12 flex flex-col gap-4 p-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-extrabold">{t(lang, 'game_store_premium_title')}</h2>
            <p className="mut store-desc mt-1">{t(lang, 'game_store_premium_sub')}</p>
          </div>
          <Link className="btn ghost small" href="/store">{t(lang, 'game_store_premium_link')}</Link>
        </section>
      </div>
    </div>
  );
}
