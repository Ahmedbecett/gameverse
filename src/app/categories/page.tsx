import type { Metadata } from 'next';
import Link from 'next/link';
import { q } from '@/lib/db';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import CategoryIcon from '@/components/games/CategoryIcon';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Categories', description: 'Browse GameVerse by genre: action, racing, sports, puzzle, adventure, strategy and multiplayer.', alternates: { canonical: '/categories' } };

/* Mockup categories screen: neon icon tiles, real per-category published-game counts. */
export default async function CategoriesPage() {
  const { lang } = await prefs();
  const cats = await q<{ name: string; slug: string; n: string }>(
    `SELECT c.name, c.slug, count(g.id)::text AS n
       FROM gameverse.categories c
       LEFT JOIN gameverse.games g ON g.category_id = c.id AND g.status = 'published'
      GROUP BY c.id, c.name, c.slug ORDER BY c.name`
  );
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'categories') }]} />
<h1 className="text-2xl font-extrabold">{t(lang, 'categories')}</h1>
      <p className="mut mt-2">{t(lang, 'categories_sub')}</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4" data-testid="category-tiles">
        {cats.map((c) => (
          <Link key={c.slug} href={`/games?category=${c.slug}`} className="panel glow no-underline p-5" style={{ color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 14 }}>
            <span className="panel flex items-center justify-center" style={{ width: 52, height: 52, borderRadius: 14, background: 'color-mix(in srgb, var(--violet) 16%, var(--bg-soft))' }}>
              <CategoryIcon slug={c.slug} id={c.slug} />
            </span>
            <span>
              <span className="block font-bold" style={{ fontSize: 15 }}>{c.name}</span>
              <span className="mut tiny">{c.n} {t(lang, 'games_count')}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
