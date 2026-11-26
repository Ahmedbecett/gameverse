import GameCover from '@/components/games/GameCover';
import type { Metadata } from 'next';
import Link from 'next/link';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { gameOfDay, utcDayStr, untilNextUtcDay } from '@/lib/collections';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import { originalCover } from '@/lib/cover';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Game of the Day — GameVerse', description: 'One hand-verified playable game per UTC day, picked deterministically. See today\'s pick and the past week.', alternates: { canonical: '/game-of-the-day' } };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export default async function GameOfTheDayPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { lang } = await prefs();
  const sp = await searchParams;
  const raw = typeof sp.date === 'string' ? sp.date : '';
  const today = utcDayStr();
  let date = today;
  if (raw && DAY.test(raw)) {
    const maxAge = new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10);
    if (raw <= today && raw >= maxAge) date = raw;
  }
  const [pick, past] = await Promise.all([
    gameOfDay(date),
    (async () => {
      const out: { date: string; slug: string; title: string }[] = [];
      for (let i = 1; i <= 7; i++) {
        const d = new Date(Date.now() - i * 86400000);
        const ds = utcDayStr(d);
        const g = await gameOfDay(ds);
        if (g) out.push({ date: ds, slug: g.slug, title: g.title });
      }
      return out;
    })()
  ]);
  return (
    <div className="mx-auto max-w-5xl px-4 py-8" data-testid="gotd-page" data-gotd-slug={pick?.slug ?? ''} data-gotd-date={date}>
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'game_of_the_day') }]} />
      <p className="tiny" style={{ color: 'var(--electric)' }}>⭐ {t(lang, 'game_of_the_day')} — {date}{date !== today ? ' (archive)' : ''}</p>
      {pick ? (
        <div className="panel glow relative mt-3 overflow-hidden" style={{ minHeight: 240 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <GameCover src={originalCover(pick.cover_image)} alt={`${pick.title} cover art`} width={1280} height={720}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.45 }} />
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, color-mix(in srgb, var(--bg) 90%, transparent) 40%, transparent)' }} />
          <div className="relative p-6 md:p-8">
            <h1 className="text-3xl font-extrabold">{pick.title}</h1>
            <p className="mut mt-2" style={{ maxWidth: 560 }}>{pick.description}</p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Link className="btn green" href={`/play/${pick.slug}`}>{t(lang, 'play_now')} ←</Link>
              <Link className="btn ghost" href={`/games/${pick.slug}`}>{t(lang, 'game_info') ?? ''}</Link>
              {date === today ? <span className="badge">{t(lang, 'next_pick_in')} {untilNextUtcDay()}</span> : null}
            </div>
          </div>
        </div>
      ) : <p className="mut mt-4">{t(lang, 'no_data_yet')}</p>}

      <section className="panel mt-6 p-5">
        <h2 className="text-lg font-bold">{t(lang, 'past_picks')}</h2>
        <table className="table mt-2"><tbody>
          {past.map((p) => (
            <tr key={p.date}>
              <td className="mut tiny">{p.date}</td>
              <td><Link className="navlink" href={`/game-of-the-day?date=${p.date}`}>{p.title}</Link></td>
              <td style={{ textAlign: 'end' }}><Link className="btn small ghost" href={`/play/${p.slug}`}>{t(lang, 'play_now')}</Link></td>
            </tr>
          ))}
        </tbody></table>
        <p className="mut tiny mt-3">{t(lang, 'collections_sub')}</p>
      </section>
    </div>
  );
}
