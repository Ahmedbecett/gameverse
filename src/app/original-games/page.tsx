import type { Metadata } from 'next';
import { listGames } from '@/lib/games';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import GameCard from '@/components/games/GameCard';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'GameVerse Originals', description: 'Original HTML5 games built in-house by GameVerse Studio — playable instantly in your browser.', alternates: { canonical: '/original-games' } };

export default async function OriginalsPage() {
  const { lang } = await prefs();
  const games = await listGames({ type: 'play', limit: 24 });
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="text-2xl font-extrabold">{t(lang, 'originals_title')}</h1>
      <p className="mut mt-2">{t(lang, 'originals_sub')}</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {games.map((g) => <GameCard key={g.id} g={g} lang={lang} />)}
      </div>
    </div>
  );
}
