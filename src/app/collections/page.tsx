import type { Metadata } from 'next';
import Link from 'next/link';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { listCollections, gameOfDay, utcDayStr } from '@/lib/collections';
import Breadcrumbs from '@/components/seo/Breadcrumbs';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Collections — GameVerse', description: 'Curated game collections and the daily pick, chosen by GameVerse Studio.', alternates: { canonical: '/collections' } };

export default async function CollectionsPage() {
  const { lang } = await prefs();
  const [cols, gotd] = await Promise.all([listCollections(true, lang), gameOfDay(utcDayStr())]);
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'collections_title') }]} />
      <h1 className="text-2xl font-extrabold">{t(lang, 'collections_title')}</h1>
      <p className="mut mt-2">{t(lang, 'collections_sub')}</p>

      {gotd ? (
        <Link href="/game-of-the-day" className="panel glow mt-6 flex flex-wrap items-center justify-between gap-4 p-5 no-underline" data-testid="gotd-teaser" style={{ color: 'var(--text)' }}>
          <div>
            <p className="tiny" style={{ color: 'var(--electric)' }}>⭐ {t(lang, 'game_of_the_day')}</p>
            <h2 className="mt-1 text-xl font-extrabold">{gotd.title}</h2>
          </div>
          <span className="btn green">{t(lang, 'play_now')} ←</span>
        </Link>
      ) : null}

      <div className="mt-6 grid gap-4 md:grid-cols-2" data-testid="collections-page">
        {cols.map((c) => (
          <Link key={c.slug} href={`/collections/${c.slug}`} className="panel card-game p-5 no-underline" style={{ color: 'var(--text)' }}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold">🏅 {c.title}</h2>
              <span className="badge">{c.item_count}</span>
            </div>
            <p className="mut tiny mt-2">{c.description}</p>
          </Link>
        ))}
        {cols.length === 0 ? <p className="mut tiny">{t(lang, 'no_data_yet')}</p> : null}
      </div>
    </div>
  );
}
