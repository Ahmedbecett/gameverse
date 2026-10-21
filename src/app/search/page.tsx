import type { Metadata } from 'next';
import Link from 'next/link';
import { listGames } from '@/lib/games';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }): Promise<Metadata> {
  const sp = await searchParams;
  return { title: sp.q ? `Search: ${sp.q}` : 'Search', robots: { index: false, follow: true }, alternates: { canonical: '/search' } };
}

/* Mockup search & results screen: query bar + result rows with thumb, meta badges and a direct action button. */
export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { lang } = await prefs();
  const qy = (sp.q ?? '').trim();
  const rows = qy ? await listGames({ q: qy, limit: 30 }) : [];
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-extrabold">{t(lang, 'search_title')}</h1>
      <p className="mut mt-2">{t(lang, 'search_sub')}</p>
      <form role="search" action="/search" method="get" className="panel mt-5 flex gap-2 p-3">
        <input className="input" name="q" defaultValue={qy} placeholder={t(lang, 'search_placeholder')} aria-label={t(lang, 'search_placeholder')} autoFocus />
        <button className="btn" type="submit">{t(lang, 'search_title')}</button>
      </form>
      {qy ? (
        <>
          <p className="mut tiny mt-4" data-testid="results-count">{rows.length} {t(lang, 'results_count')} — “{qy}”</p>
          {rows.length === 0 ? <p className="mut mt-4" data-testid="empty-results">{t(lang, 'empty_results')}</p> : (
            <ul className="mt-4 flex flex-col gap-3">
              {rows.map((g) => (
                <li key={g.id} className="panel flex flex-wrap items-center gap-4 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={g.cover_image} alt={`${g.title} cover art`} width={160} height={90} loading="lazy" style={{ width: 96, height: 54, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--line)' }} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/games/${g.slug}`} className="no-underline" style={{ color: 'var(--text)' }}><strong style={{ fontSize: 15 }}>{g.title}</strong></Link>
                    <div className="mt-1 flex flex-wrap gap-1">
                      <span className={`badge ${g.game_type !== 'download' ? 'ok' : ''}`}>{g.game_type !== 'download' ? t(lang, 'live_tag') : t(lang, 'dl_tag')}</span>
                      {g.category_name ? <span className="badge">{g.category_name}</span> : null}
                      {g.platforms.slice(0, 3).map((p) => <span key={p} className="badge">{p}</span>)}
                    </div>
                  </div>
                  {g.game_type !== 'download'
                    ? <Link className="btn small" href={`/play/${g.slug}`}>{t(lang, 'play_now')}</Link>
                    : <Link className="btn green small" href={`/games/${g.slug}#download`}>{t(lang, 'download')}</Link>}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
    </div>
  );
}
