import GameCover from '@/components/games/GameCover';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getGame, relatedGames } from '@/lib/games';
import { q, one } from '@/lib/db';
import { prefs } from '@/lib/prefs';
import { cookies } from 'next/headers';
import { isLang } from '@/lib/i18n';
import { t } from '@/lib/i18n';
import { site, videoGameJsonLd, langAlternates } from '@/lib/seo';
import JsonLd from '@/components/seo/JsonLd';
import GameCard from '@/components/games/GameCard';
import GameActions from '@/components/games/GameActions';
import GameTabs from '@/components/games/GameTabs';
import ShareRow from '@/components/games/ShareRow';
import Breadcrumbs from '@/components/seo/Breadcrumbs';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const g = await getGame(slug);
  const langRaw = (await cookies()).get('gv_lang')?.value;
  const mLang = isLang(langRaw) ? langRaw : 'en';
  const mLoc = g && mLang !== 'en' ? await one<{ description: string }>(`SELECT description FROM gameverse.games_i18n WHERE game_id = $1 AND lang = $2`, [g.id, mLang]) : null;
  if (g && mLoc?.description) (g as { description: string }).description = mLoc.description;
  if (!g || g.status !== 'published') return { robots: { index: false, follow: false } };
  return {
    title: g.title,
    description: g.description,
    alternates: { canonical: `/games/${g.slug}`, languages: langAlternates(`/games/${g.slug}`) },
    openGraph: {
      title: g.title, description: g.description, url: `${site.url}/games/${g.slug}`, type: 'website',
      images: [{ url: coverUrl(g.cover_image), width: 1280, height: 720, alt: `${g.title} cover art` }]
    },
    twitter: { card: 'summary_large_image', title: g.title, description: g.description, images: [coverUrl(g.cover_image)] }
  };
}

const fmtBytes = (n: number | null) => (n ? `${(n / 1048576).toFixed(1)} MB` : '');
const coverUrl = (cover: string) => (cover.startsWith('http') ? cover : `${site.url}${cover}`);

/* Mockup game-detail screen: cover left, title/badges/version/requirements + big action
   right, then description/info/reviews tabs and a similar-games row. */
export default async function GamePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = await getGame(slug);
  if (!g || g.status !== 'published') notFound();
  const { lang } = await prefs();
  const loc = lang !== 'en' ? await one<{ description: string; long_description: string }>(`SELECT description, long_description FROM gameverse.games_i18n WHERE game_id = $1 AND lang = $2`, [g.id, lang]) : null;
  const desc = loc?.description || g.description;
  const longDesc = loc?.long_description || g.long_description || desc;
  const [reviews, related, topWeek] = await Promise.all([
    q<{ username: string | null; rating: number; comment: string; created_at: string }>(
      `SELECT u.username, r.rating, r.comment, r.created_at FROM gameverse.reviews r JOIN gameverse.users u ON u.id = r.user_id WHERE r.game_id = $1 ORDER BY r.created_at DESC LIMIT 20`,
      [g.id]
    ),
    relatedGames(g),
    q<{ username: string | null; score: number }>(
      `SELECT u.username, p.score FROM gameverse.play_sessions p LEFT JOIN gameverse.users u ON u.id = p.user_id
        WHERE p.game_id = $1 AND p.score IS NOT NULL AND p.completed_at > now() - interval '7 days'
        ORDER BY p.score DESC LIMIT 5`,
      [g.id]
    )
  ]);
  const plays = Number(g.play_count ?? 0);
  const reqList = (g.requirements ?? '').split(/[,;\n·]/).map((r) => r.trim()).filter(Boolean);
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <JsonLd data={videoGameJsonLd({ title: g.title, slug: g.slug, description: g.description, cover: g.cover_image, developer: g.developer, platforms: g.platforms, ratingAvg: g.rating_avg ? Number(g.rating_avg) : null, ratingCount: g.rating_count ? Number(g.rating_count) : null })} />
      <div className="grid gap-8 lg:grid-cols-[1.25fr_1fr]">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <GameCover src={g.cover_image} alt={`${g.title} cover art`} width={1280} height={720}
            style={{ width: '100%', borderRadius: 'var(--r-lg)', border: '1px solid var(--line)', aspectRatio: '16 / 9', objectFit: 'cover', boxShadow: 'var(--shadow-1)' }} />
        </div>
        <div>
          <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { href: '/games', label: t(lang, 'nav_games') }, { label: g.title }]} />
<h1 className="mt-3 text-3xl font-extrabold tracking-tight">{g.title}</h1>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className={`badge ${g.game_type !== 'download' ? 'ok' : ''}`}>{g.game_type !== 'download' ? t(lang, 'live_tag') : t(lang, 'dl_tag')}</span>
            {g.category_name ? <span className="badge">{g.category_name}</span> : null}
            {g.platforms.map((p) => <span key={p} className="badge">{p}</span>)}
            {g.version ? <span className="badge">{t(lang, 'version')} {g.version}</span> : null}
            {g.rating_avg ? <span className="badge ok">★ {Number(g.rating_avg).toFixed(1)} / 5 ({g.rating_count})</span> : null}
          </div>
          <ShareRow slug={g.slug} title={g.title} lang={lang} />
          <p className="mut mt-3" style={{ lineHeight: 1.7 }}>{desc}</p>

          {reqList.length > 0 ? (
            <section className="mt-4">
              <h2 className="font-bold" style={{ fontSize: 14 }}>{t(lang, 'requirements')}</h2>
              <ul className="mt-2 flex flex-col gap-1">
                {reqList.map((r) => (
                  <li key={r} className="mut tiny flex items-center gap-2">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
                    {r}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <div id="download" className="mt-5">
            <GameActions gameId={g.id} slug={g.slug} gameType={g.game_type} assets={g.download_assets} hasSource={!!g.download_url} lang={lang} labels={{ play: t(lang, 'play_now'), download: t(lang, 'download'), fav: t(lang, 'add_favorite'), unfav: t(lang, 'remove_favorite'), report: t(lang, 'report'), reason: t(lang, 'report_reason'), submit: t(lang, 'submit') }} />
          </div>

          <table className="table mt-5">
            <tbody>
              <tr><th>{t(lang, 'developer')}</th><td>{g.developer || '—'}</td></tr>
              {g.publisher ? <tr><th>{t(lang, 'publisher')}</th><td>{g.publisher}</td></tr> : null}
              <tr><th>{t(lang, 'license')}</th><td>{g.license_type || '—'}</td></tr>
              <tr><th>{t(lang, 'play_sessions')}</th><td>{plays}</td></tr>
              <tr>
                <th>{t(lang, 'source')}</th>
                <td>
                  {g.download_url ? <a href={g.download_url} rel="noopener nofollow" style={{ color: 'var(--electric)' }}>{g.download_url}</a> : '—'}
                  {' '}
                  <span className={`badge ${g.link_status === 'ok' ? 'ok' : g.link_status === 'broken' ? 'bad' : ''}`}>
                    {g.link_status === 'ok' ? t(lang, 'link_ok') : g.link_status === 'broken' ? t(lang, 'link_broken') : t(lang, 'link_unchecked')}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {g.game_type !== 'download' ? (
        <section className="panel p-4 mt-8">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">{t(lang, 'top_players')}</h2>
            <Link className="tiny no-underline" style={{ color: 'var(--electric)' }} href="/leaderboards">{t(lang, 'lead_title')} →</Link>
          </div>
          {topWeek.length === 0 ? <p className="mut tiny mt-2">{t(lang, 'no_scores')}</p> : (
            <table className="table mt-2">
              <thead><tr><th>#</th><th>{t(lang, 'player')}</th><th>{t(lang, 'score')}</th></tr></thead>
              <tbody>
                {topWeek.map((r, i) => (
                  <tr key={i}><td>{i + 1}</td><td>{r.username ?? '—'}</td><td className="font-bold">{r.score}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      ) : null}

      <section className="mt-10">
        {/* Official/community screenshots (free licenses, attribution shown) */}
        {g.screenshots?.length ? (
          <section className="mt-8" aria-label={t(lang, 'screenshots_title')}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-extrabold md:text-xl">🖼️ {t(lang, 'screenshots_title')}</h2>
            </div>
            <div className="rail" style={{ gridAutoColumns: '260px' }}>
              {g.screenshots.map((s, i) => (
                <figure key={s.path} className="panel" style={{ margin: 0, overflow: 'hidden' }}>
                  <a href={s.path} target="_blank" rel="noopener" aria-label={`${g.title} screenshot ${i + 1}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={s.path} alt={`${g.title} screenshot ${i + 1}`} width={1024} height={768} loading="lazy"
                      style={{ width: '100%', height: 150, objectFit: 'cover', display: 'block' }} />
                  </a>
                  <figcaption className="mut p-2" style={{ fontSize: 10.5, lineHeight: 1.4 }}>{s.credit} · {s.license}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        ) : null}

        <GameTabs
          labels={[t(lang, 'tab_desc'), t(lang, 'tab_info'), t(lang, 'tab_reviews')]}
          panels={[
            <div key="desc">
              <p style={{ lineHeight: 1.8 }}>{longDesc}</p>
              {g.instructions ? <p className="mut tiny mt-3"><strong>{t(lang, 'controls')}:</strong> {g.instructions}</p> : null}
              <p className="mut tiny mt-3">{g.source_note}</p>
            </div>,
            <div key="info" className="panel p-5">
              <table className="table">
                <tbody>
                  <tr><th>{t(lang, 'version')}</th><td>{g.version || '—'}</td></tr>
                  <tr><th>{t(lang, 'size')}</th><td>{fmtBytes(g.file_size_bytes) || '—'}</td></tr>
                  <tr><th>{t(lang, 'updated')}</th><td>{g.released_at ? new Date(g.released_at).toISOString().slice(0, 10) : '—'}</td></tr>
                  <tr><th>{t(lang, 'requirements')}</th><td>{g.requirements || '—'}</td></tr>
                  <tr><th>{t(lang, 'license')}</th><td>{g.license_type || '—'}</td></tr>
                  <tr><th>{t(lang, 'developer')}</th><td>{g.developer || '—'}</td></tr>
                  {g.publisher ? <tr><th>{t(lang, 'publisher')}</th><td>{g.publisher}</td></tr> : null}
                  {g.permission_proof ? <tr><th>{t(lang, 'permission')}</th><td>{g.permission_proof}</td></tr> : null}
                </tbody>
              </table>
            </div>,
            <div key="reviews">
              {reviews.length === 0 ? <p className="mut tiny">{t(lang, 'no_reviews')}</p> : (
                <ul className="flex flex-col gap-3">
                  {reviews.map((r, i) => (
                    <li key={i} className="panel p-4">
                      <p className="font-bold" style={{ fontSize: 14 }}>{r.username ?? 'Player'} <span style={{ color: 'var(--green)' }}>★ {r.rating}</span></p>
                      {r.comment ? <p className="mut tiny mt-1">{r.comment}</p> : null}
                      <p className="mut tiny mt-1">{new Date(r.created_at).toISOString().slice(0, 10)}</p>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-4">
                <GameActions reviewOnly gameId={g.id} slug={g.slug} gameType={g.game_type} assets={[]} lang={lang} labels={{ play: '', download: '', fav: '', unfav: '', report: '', reason: '', submit: t(lang, 'submit'), write: t(lang, 'write_review'), rating: t(lang, 'your_rating'), comment: t(lang, 'comment'), signIn: t(lang, 'sign_in_hint') }} />
              </div>
            </div>
          ]}
        />
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-bold">{t(lang, 'similar')}</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {related.map((r) => <GameCard key={r.id} g={r} lang={lang} />)}
        </div>
      </section>
    </div>
  );
}
