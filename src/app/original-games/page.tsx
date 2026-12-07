import GameCover from '@/components/games/GameCover';
import type { Metadata } from 'next';
import Link from 'next/link';
import { listGames } from '@/lib/games';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import GameCard from '@/components/games/GameCard';
import { originalCover } from '@/lib/cover';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'GameVerse Originals',
  description: '26 original HTML5 games built in-house by GameVerse Studio — playable instantly in your browser.',
  alternates: { canonical: '/original-games' }
};

export default async function OriginalsPage() {
  const { lang } = await prefs();
  const games = await listGames({ original: true, sort: 'plays', limit: 60 });
  const [featured, ...rest] = games;
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'originals_title') }]} />
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold">{t(lang, 'originals_title')}</h1>
        <span className="badge ok">{games.length} {t(lang, 'games_count')}</span>
      </div>
      <p className="mut mt-2">{t(lang, 'originals_sub')}</p>

      {featured ? (
        <section className="panel glow relative mt-6 overflow-hidden" data-testid="originals-featured" style={{ minHeight: 260 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <GameCover src={originalCover(featured.cover_image)} alt={`${featured.title} cover art`} width={1280} height={720} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, color-mix(in srgb, var(--bg) 92%, transparent) 30%, color-mix(in srgb, var(--violet) 30%, transparent))' }} />
          <div className="relative flex flex-wrap items-center gap-6 p-6 md:p-10">
            <div className="flex-1" style={{ minWidth: 240 }}>
              <p className="tiny mut">{t(lang, 'featured_original')}</p>
              <h2 className="mt-1 text-3xl font-extrabold">{featured.title}</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                <span className="badge ok">{t(lang, 'live_tag')}</span>
                <span className="badge">{t(lang, 'html5_badge')}</span>
                {featured.category_name ? <span className="badge">{featured.category_name}</span> : null}
              </div>
              <p className="mut tiny mt-3" style={{ maxWidth: 460 }}>{featured.description}</p>
              <Link className="btn mt-4" href={`/play/${featured.slug}`}>{t(lang, 'play_now')} {lang === 'ar' ? '←' : '→'}</Link>
            </div>
            <Link href={`/play/${featured.slug}`} aria-label={`${t(lang, 'play_now')} ${featured.title}`}
              className="panel flex items-center justify-center no-underline" style={{ width: 74, height: 74, borderRadius: 999, background: 'color-mix(in srgb, var(--violet) 45%, var(--bg))' }}>
              <svg width="30" height="30" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
            </Link>
          </div>
        </section>
      ) : null}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rest.map((g) => <GameCard key={g.id} g={g} lang={lang} />)}
      </div>
    </div>
  );
}
