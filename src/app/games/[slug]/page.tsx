import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getGame, relatedGames } from '@/lib/games';
import { q } from '@/lib/db';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { site, videoGameJsonLd } from '@/lib/seo';
import JsonLd from '@/components/seo/JsonLd';
import GameCard from '@/components/games/GameCard';
import GameActions from '@/components/games/GameActions';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const g = await getGame(slug);
  if (!g || g.status !== 'published') return { robots: { index: false, follow: false } };
  return {
    title: g.title,
    description: g.description,
    alternates: { canonical: `/games/${g.slug}` },
    openGraph: { title: g.title, description: g.description, url: `${site.url}/games/${g.slug}`, type: 'website' }
  };
}

const fmtBytes = (n: number | null) => (n ? `${(n / 1048576).toFixed(1)} MB` : '');

export default async function GamePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = await getGame(slug);
  if (!g || g.status !== 'published') notFound();
  const { lang } = await prefs();
  const [reviews, related] = await Promise.all([
    q<{ username: string | null; rating: number; comment: string; created_at: string }>(
      `SELECT u.username, r.rating, r.comment, r.created_at FROM gameverse.reviews r JOIN gameverse.users u ON u.id = r.user_id WHERE r.game_id = $1 ORDER BY r.created_at DESC LIMIT 20`,
      [g.id]
    ),
    relatedGames(g)
  ]);
  const plays = Number(g.play_count ?? 0);
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <JsonLd data={videoGameJsonLd({ title: g.title, slug: g.slug, description: g.description, cover: g.cover_image, developer: g.developer, platforms: g.platforms, ratingAvg: g.rating_avg ? Number(g.rating_avg) : null, ratingCount: g.rating_count ? Number(g.rating_count) : null })} />
      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={g.cover_image} alt={`${g.title} cover art`} width={1280} height={720} style={{ width: '100%', borderRadius: 16, border: '1px solid var(--line)' }} />
          <h1 className="mt-5 text-3xl font-extrabold">{g.title}</h1>
          <div className="mt-2 flex flex-wrap gap-2">
            {g.category_name ? <span className="badge">{g.category_name}</span> : null}
            {g.platforms.map((p) => <span key={p} className="badge">{p}</span>)}
            <span className="badge">{plays} {t(lang, 'play_sessions')}</span>
            {g.rating_avg ? <span className="badge ok">★ {Number(g.rating_avg).toFixed(1)} / 5 ({g.rating_count})</span> : null}
          </div>
          <p className="mt-4" style={{ lineHeight: 1.7 }}>{g.long_description || g.description}</p>
          {g.instructions ? <p className="mut tiny mt-3"><strong>{t(lang, 'controls')}:</strong> {g.instructions}</p> : null}
          <div className="mt-5"><GameActions gameId={g.id} slug={g.slug} gameType={g.game_type} assets={g.download_assets} lang={lang} labels={{ play: t(lang, 'play_now'), download: t(lang, 'download'), fav: t(lang, 'add_favorite'), unfav: t(lang, 'remove_favorite'), report: t(lang, 'report'), reason: t(lang, 'report_reason'), submit: t(lang, 'submit') }} /></div>

          {g.game_type !== 'play' ? (
            <section id="download" className="panel mt-8 p-5">
              <h2 className="text-lg font-bold">{t(lang, 'downloads_title')}</h2>
              <table className="table mt-3">
                <tbody>
                  <tr><th>{t(lang, 'version')}</th><td>{g.version || '—'}</td></tr>
                  <tr><th>{t(lang, 'size')}</th><td>{fmtBytes(g.file_size_bytes) || '—'}</td></tr>
                  <tr><th>{t(lang, 'updated')}</th><td>{g.released_at ? new Date(g.released_at).toISOString().slice(0, 10) : '—'}</td></tr>
                  <tr><th>{t(lang, 'requirements')}</th><td>{g.requirements || '—'}</td></tr>
                  <tr><th>{t(lang, 'license')}</th><td>{g.license_type || '—'}</td></tr>
                  <tr><th>{t(lang, 'developer')}</th><td>{g.developer || '—'}</td></tr>
                  {g.publisher ? <tr><th>{t(lang, 'publisher')}</th><td>{g.publisher}</td></tr> : null}
                  {g.permission_proof ? <tr><th>{t(lang, 'permission')}</th><td>{g.permission_proof}</td></tr> : null}
                  <tr>
                    <th>{t(lang, 'source')}</th>
                    <td>
                      {g.download_url ? <a href={g.download_url} rel="noopener nofollow" style={{ color: 'var(--electric)' }}>{new URL(g.download_url).hostname}</a> : '—'}
                      {' '}
                      <span className={`badge ${g.link_status === 'ok' ? 'ok' : g.link_status === 'broken' ? 'bad' : ''}`}>
                        {g.link_status === 'ok' ? t(lang, 'link_ok') : g.link_status === 'broken' ? t(lang, 'link_broken') : t(lang, 'link_unchecked')}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
              <p className="mut tiny mt-3">{g.source_note}</p>
            </section>
          ) : null}

          <section className="mt-8">
            <h2 className="text-lg font-bold">{t(lang, 'reviews')}</h2>
            {reviews.length === 0 ? <p className="mut tiny mt-2">{t(lang, 'no_reviews')}</p> : (
              <ul className="mt-3 flex flex-col gap-3">
                {reviews.map((r, i) => (
                  <li key={i} className="panel p-4">
                    <p className="font-bold" style={{ fontSize: 14 }}>{r.username ?? 'Player'} <span style={{ color: 'var(--green)' }}>★ {r.rating}</span></p>
                    {r.comment ? <p className="mut tiny mt-1">{r.comment}</p> : null}
                    <p className="mut tiny mt-1">{new Date(r.created_at).toISOString().slice(0, 10)}</p>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4"><GameActions reviewOnly gameId={g.id} slug={g.slug} gameType={g.game_type} assets={[]} lang={lang} labels={{ play: '', download: '', fav: '', unfav: '', report: '', reason: '', submit: t(lang, 'submit'), write: t(lang, 'write_review'), rating: t(lang, 'your_rating'), comment: t(lang, 'comment'), signIn: t(lang, 'sign_in_hint') }} /></div>
          </section>
        </div>

        <aside>
          <h2 className="text-lg font-bold">{t(lang, 'similar')}</h2>
          <div className="mt-3 flex flex-col gap-4">
            {related.map((r) => <GameCard key={r.id} g={r} lang={lang} />)}
          </div>
        </aside>
      </div>
    </div>
  );
}
