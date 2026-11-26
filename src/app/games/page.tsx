import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getCategory, listGames } from '@/lib/games';
import { q } from '@/lib/db';
import { prefs } from '@/lib/prefs';
import { t, type Lang } from '@/lib/i18n';
import { localizedAlternates } from '@/lib/seo';
import GameCard from '@/components/games/GameCard';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }): Promise<Metadata> {
  const sp = await searchParams;
  const category = sp.category ? await getCategory(sp.category) : null;
  const title = sp.q ? `Search: ${sp.q}` : category ? `Category: ${category.name}` : 'Game Library';
  /* Filter/search URLs are thin variants: consolidate them onto one strong URL
     (the clean category page when one exists, otherwise /games). */
  return {
    title,
    alternates: await localizedAlternates(category ? `/games/category/${category.slug}` : '/games'),
    robots: { index: !['q', 'category', 'platform', 'type', 'sort', 'page'].some((key) => sp[key]), follow: true }
  };
}

const platformChips = (lang: Lang, type: string, active?: string) => (
  <>
    <Link className={`chip ${!active ? 'active' : ''}`} href={`/games?type=${type}`}>{t(lang, 'chip_all')}</Link>
    <Link className={`chip ${active === 'Windows' ? 'active' : ''}`} href={`/games?type=${type}&platform=Windows`}>{t(lang, 'chip_pc')}</Link>
    <Link className={`chip ${active === 'Android' ? 'active' : ''}`} href={`/games?type=${type}&platform=Android`}>{t(lang, 'chip_android')}</Link>
  </>
);

export default async function GamesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { lang } = await prefs();
  /* Unknown category = genuinely missing page. A 200 with "no games found"
     was flagged by Google as Soft 404 on 2026-11-17. */
  if (sp.category && !(await getCategory(sp.category))) notFound();
  const page = Math.max(1, Math.min(1000, Math.floor(Number(sp.page) || 1)));
  const offset = (page - 1) * 24;
  const pageHref = (n: number) => { const query = new URLSearchParams(); for (const [k, v] of Object.entries(sp)) if (v && k !== 'page') query.set(k, v); if (n > 1) query.set('page', String(n)); const str = query.toString(); return `/games${str ? `?${str}` : ''}`; };
  const [live, downloads, cats] = await Promise.all([
    listGames({ q: sp.q, category: sp.category, platform: sp.type === 'play' ? sp.platform : undefined, sort: sp.sort, type: 'play', limit: 24, offset }),
    listGames({ q: sp.q, category: sp.category, platform: sp.type === 'download' ? sp.platform : undefined, sort: sp.sort, type: 'download', limit: 24, offset }),
    q<{ name: string; slug: string }>(`SELECT name, slug FROM gameverse.categories ORDER BY name`)
  ]);
  const both = await listGames({ q: sp.q, category: sp.category, sort: sp.sort, type: 'both', limit: 24, offset });
  const liveRows = [...live, ...both];
  const dlRows = [...downloads, ...both];
  return (
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 lg:grid-cols-[230px_1fr]">
      <aside className="panel hidden h-fit p-4 lg:block" data-testid="games-sidebar">
        <nav className="flex flex-col gap-2">
          <Link className="navlink" href="/">{t(lang, 'side_home')}</Link>
          <Link className="navlink" href="/games?type=play" aria-current="page">{t(lang, 'live_panel')}</Link>
          <Link className="navlink" href="/games?type=download">{t(lang, 'dl_panel')}</Link>
          <Link className="navlink" href="/original-games">{t(lang, 'originals_title')}</Link>
          <p className="mut tiny mt-2 mb-1">{t(lang, 'side_cats')}</p>
          {cats.map((c) => <Link key={c.slug} className="navlink" href={`/games/category/${c.slug}`}>{c.name}</Link>)}
          <Link className="navlink mt-2" href="/profile#favorites">{t(lang, 'favorites')}</Link>
          <Link className="navlink" href="/profile">{t(lang, 'nav_profile')}</Link>
        </nav>
      </aside>

      <div>
        <h1 className="text-2xl font-extrabold">{t(lang, 'library_title')}</h1>
        <form role="search" className="mt-4 flex flex-wrap gap-2" action="/games" method="get">
          <input className="input" style={{ maxWidth: 320 }} name="q" defaultValue={sp.q ?? ''} placeholder={t(lang, 'search_placeholder')} aria-label={t(lang, 'search_placeholder')} />
          {sp.type ? <input type="hidden" name="type" value={sp.type} /> : null}
          <select className="input" style={{ maxWidth: 170 }} name="sort" defaultValue={sp.sort ?? ''} aria-label="Sort">
            <option value="">Newest</option>
            <option value="plays">Most played</option>
            <option value="rating">Top rated</option>
          </select>
          <button className="btn" type="submit">{t(lang, 'search_placeholder').replace('…', '')}</button>
        </form>

        <section className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">{t(lang, 'live_panel')}</h2>
            <div className="flex gap-2">{platformChips(lang, 'play', sp.type === 'play' ? sp.platform : undefined)}</div>
          </div>
          <p className="mut tiny">{t(lang, 'live_panel_sub')}</p>
          {liveRows.length === 0 ? <p className="mut mt-4" data-testid="empty-results">{t(lang, 'empty_results')}</p> : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {liveRows.map((g) => <GameCard key={g.id} g={g} lang={lang} />)}
            </div>
          )}
        </section>

        <section className="mt-10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">{t(lang, 'dl_panel')}</h2>
            <div className="flex gap-2">{platformChips(lang, 'download', sp.type === 'download' ? sp.platform : undefined)}</div>
          </div>
          <p className="mut tiny">{t(lang, 'dl_panel_sub')}</p>
          {dlRows.length === 0 ? <p className="mut mt-4">{t(lang, 'empty_results')}</p> : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {dlRows.map((g) => <GameCard key={g.id} g={g} lang={lang} />)}
            </div>
          )}
        </section>
        {(page > 1 || live.length === 24 || downloads.length === 24 || both.length === 24) ? <nav className="mt-8 flex gap-3" aria-label="Pagination">
          {page > 1 ? <Link className="btn ghost" href={pageHref(page - 1)}>← Previous</Link> : null}
          {(live.length === 24 || downloads.length === 24 || both.length === 24) ? <Link className="btn ghost" href={pageHref(page + 1)}>Next →</Link> : null}
        </nav> : null}
      </div>
    </div>
  );
}
