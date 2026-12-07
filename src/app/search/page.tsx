import GameCover from '@/components/games/GameCover';
import type { Metadata } from 'next';
import Link from 'next/link';
import { listGames } from '@/lib/games';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import { originalCover } from '@/lib/cover';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }): Promise<Metadata> {
  const sp = await searchParams;
  return { title: sp.q ? `Search: ${sp.q}` : 'Search', robots: { index: false, follow: true }, alternates: { canonical: '/search' } };
}

/* Search & discovery (spec §H): full-text query over titles, descriptions and
   developers, plus real filters — type, originals, platform, sort. */
export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { lang } = await prefs();
  const qy = (sp.q ?? '').trim();
  const type = sp.type === 'play' || sp.type === 'download' ? sp.type : undefined;
  const original = sp.original === '1';
  const platform = sp.platform && ['Web', 'Windows', 'Android', 'Linux', 'Mobile Web'].includes(sp.platform) ? sp.platform : undefined;
  const sort = sp.sort && ['plays', 'rating', 'new'].includes(sp.sort) ? sp.sort : undefined;
  const rows = qy || type || original || platform || sort ? await listGames({ q: qy || undefined, type, original, platform, sort, limit: 30 }) : [];

  const qs = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { q: qy || undefined, type, original: original ? '1' : undefined, platform, sort, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return `/search${s ? `?${s}` : ''}`;
  };
  const chip = (href: string, active: boolean, label: string) => (
    <Link key={label} className={`chip ${active ? 'active' : ''}`} href={href}>{label}</Link>
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'search_title') }]} />
      <h1 className="text-2xl font-extrabold">{t(lang, 'search_title')}</h1>
      <p className="mut mt-2">{t(lang, 'search_sub')}</p>
      <form role="search" action="/search" method="get" className="panel mt-5 flex gap-2 p-3">
        <input className="input" name="q" defaultValue={qy} placeholder={t(lang, 'search_placeholder')} aria-label={t(lang, 'search_placeholder')} autoFocus />
        {type ? <input type="hidden" name="type" value={type} /> : null}
        {original ? <input type="hidden" name="original" value="1" /> : null}
        {platform ? <input type="hidden" name="platform" value={platform} /> : null}
        {sort ? <input type="hidden" name="sort" value={sort} /> : null}
        <button className="btn" type="submit">{t(lang, 'search_title')}</button>
      </form>

      <div className="mt-4 flex flex-wrap gap-2" data-testid="search-filters">
        {chip(qs({ type: undefined }), !type, t(lang, 'all'))}
        {chip(qs({ type: 'play' }), type === 'play', t(lang, 'live_tag'))}
        {chip(qs({ type: 'download' }), type === 'download', t(lang, 'dl_tag'))}
        {chip(qs({ original: original ? undefined : '1' }), original, t(lang, 'filter_originals'))}
        <span aria-hidden="true" className="mut tiny self-center">|</span>
        {chip(qs({ platform: undefined }), !platform, t(lang, 'all'))}
        {['Web', 'Windows', 'Android'].map((p) => chip(qs({ platform: p }), platform === p, p))}
        <span aria-hidden="true" className="mut tiny self-center">|</span>
        {chip(qs({ sort: undefined }), !sort, t(lang, 'sort_newest'))}
        {chip(qs({ sort: 'plays' }), sort === 'plays', t(lang, 'sort_plays'))}
        {chip(qs({ sort: 'rating' }), sort === 'rating', t(lang, 'sort_rating'))}
      </div>

      {rows.length > 0 || qy || type || original || platform ? (
        <>
          <p className="mut tiny mt-4" data-testid="results-count">{rows.length} {t(lang, 'results_count')}{qy ? ` — “${qy}”` : ''}</p>
          {rows.length === 0 ? <p className="mut mt-4" data-testid="empty-results">{t(lang, 'empty_results')}</p> : (
            <ul className="mt-4 flex flex-col gap-3">
              {rows.map((g) => (
                <li key={g.id} className="panel flex flex-wrap items-center gap-4 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <GameCover src={originalCover(g.cover_image)} alt={`${g.title} cover art`} width={160} height={90} loading="lazy" style={{ width: 96, height: 54, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--line)' }} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/games/${g.slug}`} className="no-underline" style={{ color: 'var(--text)' }}><strong style={{ fontSize: 15 }}>{g.title}</strong></Link>
                    <div className="mt-1 flex flex-wrap gap-1">
                      <span className={`badge ${g.game_type !== 'download' ? 'ok' : ''}`}>{g.game_type !== 'download' ? t(lang, 'live_tag') : t(lang, 'dl_tag')}</span>
                      {g.engine ? <span className="badge ok">GameVerse Original</span> : null}
                      {g.category_name ? <span className="badge">{g.category_name}</span> : null}
                      {g.platforms.slice(0, 3).map((p) => <span key={p} className="badge">{p}</span>)}
                      {g.developer ? <span className="mut tiny self-center">{g.developer}</span> : null}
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
