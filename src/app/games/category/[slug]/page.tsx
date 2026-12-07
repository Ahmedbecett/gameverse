import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCategory, listGames } from '@/lib/games';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { localizedAlternates, site } from '@/lib/seo';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import JsonLd from '@/components/seo/JsonLd';
import GameCard from '@/components/games/GameCard';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ slug: string }> };

/* Clean, indexable landing page for each real category. The old
   /games?category=slug URLs canonicalise here; unknown slugs 404 instead of
   returning an empty "no results" 200 (a classic soft 404 in Search Console). */
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const c = await getCategory(slug);
  if (!c) return { robots: { index: false, follow: false } };
  const description = `${c.description} Browse every GameVerse title in ${c.name}, with real play sessions, honest licenses and official sources.`;
  return {
    title: `${c.name} games — GameVerse`,
    description,
    alternates: await localizedAlternates(`/games/category/${c.slug}`),
    openGraph: { title: `${c.name} games — GameVerse`, description, url: `${site.url}/games/category/${c.slug}`, type: 'website' }
  };
}

export default async function CategoryPage({ params }: Params) {
  const { slug } = await params;
  const { lang } = await prefs();
  const c = await getCategory(slug);
  if (!c) notFound();
  const games = await listGames({ category: c.slug, limit: 48 });
  if (games.length === 0) notFound();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `${c.name} games — GameVerse`,
    description: c.description,
    url: `${site.url}/games/category/${c.slug}`,
    mainEntity: games.map((g) => ({ '@type': 'VideoGame', name: g.title, url: `${site.url}/games/${g.slug}` }))
  };
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Breadcrumbs items={[
        { href: '/', label: t(lang, 'nav_home') },
        { href: '/categories', label: t(lang, 'categories') },
        { label: c.name }
      ]} />
      <h1 className="mt-4 text-2xl font-extrabold" data-testid="category-page-title">{c.name} games</h1>
      <p className="mut mt-2">{c.description} <span className="tiny">({games.length} {t(lang, 'games_count')})</span></p>
      {games.length === 0 ? (
        <p className="mut mt-6">{t(lang, 'empty_results')}</p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {games.map((g) => <GameCard key={g.id} g={g} lang={lang} />)}
        </div>
      )}
      <JsonLd data={jsonLd} />
    </div>
  );
}
