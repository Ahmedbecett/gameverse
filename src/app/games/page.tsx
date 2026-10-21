import type { Metadata } from 'next';
import Link from 'next/link';
import { listGames } from '@/lib/games';
import { q } from '@/lib/db';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { site } from '@/lib/seo';
import GameCard from '@/components/games/GameCard';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }): Promise<Metadata> {
  const sp = await searchParams;
  const title = sp.q ? `Search: ${sp.q}` : sp.category ? `Category: ${sp.category}` : 'Game Library';
  return { title, alternates: { canonical: '/games' }, robots: { index: true, follow: true } };
}

export default async function GamesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { lang } = await prefs();
  const [games, cats] = await Promise.all([
    listGames({ q: sp.q, category: sp.category, platform: sp.platform, sort: sp.sort, type: sp.type, limit: 24 }),
    q<{ name: string; slug: string }>(`SELECT name, slug FROM gameverse.categories ORDER BY name`)
  ]);
  const active = sp.category ?? '';
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="text-2xl font-extrabold">{t(lang, 'library_title')}</h1>
      <form role="search" className="mt-4 flex flex-wrap gap-2" action={`${site.url.replace(site.url, '')}/games`} method="get">
        <input className="input" style={{ maxWidth: 320 }} name="q" defaultValue={sp.q ?? ''} placeholder={t(lang, 'search_placeholder')} aria-label={t(lang, 'search_placeholder')} />
        <select className="input" style={{ maxWidth: 180 }} name="sort" defaultValue={sp.sort ?? ''} aria-label="Sort">
          <option value="">Newest</option>
          <option value="plays">Most played</option>
          <option value="rating">Top rated</option>
        </select>
        <button className="btn" type="submit">{t(lang, 'search_placeholder').replace('…', '')}</button>
      </form>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link className={`chip ${active === '' && !sp.type ? 'active' : ''}`} href="/games">{t(lang, 'all')}</Link>
        {cats.map((c) => (
          <Link key={c.slug} className={`chip ${active === c.slug ? 'active' : ''}`} href={`/games?category=${c.slug}`}>{c.name}</Link>
        ))}
        <span className="chip" style={{ opacity: 0.4 }}>|</span>
        <Link className={`chip ${sp.type === 'play' ? 'active' : ''}`} href="/games?type=play">{t(lang, 'live_panel')}</Link>
        <Link className={`chip ${sp.type === 'download' ? 'active' : ''}`} href="/games?type=download">{t(lang, 'dl_panel')}</Link>
      </div>
      {games.length === 0 ? (
        <p className="mut mt-10" data-testid="empty-results">{t(lang, 'empty_results')}</p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {games.map((g) => <GameCard key={g.id} g={g} lang={lang} />)}
        </div>
      )}
    </div>
  );
}
