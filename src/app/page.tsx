import Link from 'next/link';
import { listGames, homeStats } from '@/lib/games';
import { q } from '@/lib/db';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import GameCard from '@/components/games/GameCard';
import AdSlot from '@/components/ads/AdSlot';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const { lang } = await prefs();
  const [featured, newest, mostPlayed, originals, cats] = await Promise.all([
    listGames({ sort: 'plays', limit: 6 }),
    listGames({ sort: 'new', limit: 4 }),
    listGames({ sort: 'plays', limit: 4 }),
    listGames({ type: 'play', limit: 4 }),
    q<{ name: string; slug: string }>(`SELECT name, slug FROM gameverse.categories ORDER BY name`)
  ]);
  const stats = await homeStats();
  return (
    <>
      <section className="hero-bg">
        <div className="mx-auto max-w-7xl px-4 py-14 md:py-20">
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight">{t(lang, 'hero_title')}</h1>
          <p className="mut mt-4 max-w-2xl">{t(lang, 'hero_sub')}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link className="btn" href="/games">{t(lang, 'hero_cta')}</Link>
            <Link className="btn green" href="/original-games">{t(lang, 'originals_title')}</Link>
          </div>
          <p className="mut tiny mt-6" data-testid="real-stats">
            {stats?.games} games · {stats?.sessions} {t(lang, 'play_sessions')} · {stats?.downloads} downloads
          </p>
        </div>
      </section>

      <AdSlot slot="home_top" />

      <section className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">{t(lang, 'featured')}</h2>
          <Link className="navlink" href="/games">{t(lang, 'all')} →</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((g) => <GameCard key={g.id} g={g} lang={lang} />)}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-6">
        <h2 className="mb-4 text-xl font-bold">{t(lang, 'categories')}</h2>
        <div className="flex flex-wrap gap-2">
          {cats.map((c) => <Link key={c.slug} className="chip" href={`/games?category=${c.slug}`}>{c.name}</Link>)}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-6">
        <h2 className="mb-4 text-xl font-bold">{t(lang, 'most_played')}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {mostPlayed.map((g) => <GameCard key={g.id} g={g} lang={lang} />)}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">{t(lang, 'originals_title')}</h2>
          <Link className="navlink" href="/original-games">→</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {originals.map((g) => <GameCard key={g.id} g={g} lang={lang} />)}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-6">
        <h2 className="mb-4 text-xl font-bold">{t(lang, 'newest')}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {newest.map((g) => <GameCard key={g.id} g={g} lang={lang} />)}
        </div>
      </section>
    </>
  );
}
