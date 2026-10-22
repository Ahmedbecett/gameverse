import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { getCollection, collectionItems } from '@/lib/collections';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import GameCard from '@/components/games/GameCard';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const c = await getCollection(slug);
  if (!c || !c.active) return { robots: { index: false, follow: false } };
  return { title: `${c.title} — GameVerse`, description: c.description, alternates: { canonical: `/collections/${c.slug}` } };
}

export default async function CollectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { lang } = await prefs();
  const c = await getCollection(slug, lang);
  if (!c || !c.active) notFound();
  const items = await collectionItems(c.id);
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { href: '/collections', label: t(lang, 'collections_title') }, { label: c.title }]} />
      <h1 className="text-2xl font-extrabold">🏅 {c.title}</h1>
      <p className="mut mt-2" style={{ maxWidth: 720 }}>{c.description}</p>

      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" data-testid="collection-items">
        {items.map((it) => (
          <div key={it.item_id} className="flex flex-col gap-2">
            <GameCard g={it.game} lang={lang} />
            <p className="tiny mut" data-testid="curator-note" style={{ borderInlineStart: '3px solid var(--electric)', paddingInlineStart: 10 }}>
              <strong style={{ color: 'var(--text)' }}>{t(lang, 'curator_note')}:</strong> {it.note}
            </p>
          </div>
        ))}
      </div>
      {items.length === 0 ? <p className="mut tiny mt-6">{t(lang, 'no_data_yet')}</p> : null}
      <p className="mut tiny mt-8"><Link className="navlink" href="/collections">← {t(lang, 'collections_title')}</Link></p>
    </div>
  );
}
