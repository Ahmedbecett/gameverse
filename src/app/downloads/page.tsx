import GameCover from '@/components/games/GameCover';
import type { Metadata } from 'next';
import Link from 'next/link';
import { listGames } from '@/lib/games';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import { originalCover } from '@/lib/cover';
import GameActions from '@/components/games/GameActions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Downloads',
  description: 'Official installers for open-source games, verified links, real versions and sizes.',
  alternates: { canonical: '/downloads' }
};

const fmtBytes = (n?: number | null) => (n ? `${(n / 1048576).toFixed(1)} MB` : '');
const VALID_PLATFORMS = ['Android', 'Windows', 'Linux', 'macOS'] as const;

export default async function DownloadsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { lang } = await prefs();
  const platform = VALID_PLATFORMS.includes(sp.platform as any) ? sp.platform : undefined;
  const games = await listGames({ type: 'download', platform, q: sp.q, limit: 80 });
  const both = await listGames({ type: 'both', platform, q: sp.q, limit: 80 });
  const rows = [...games, ...both.filter((b) => !games.some((g) => g.id === b.id))];

  const chip = (p?: string) => {
    const u = new URLSearchParams();
    if (p) u.set('platform', p);
    if (sp.q) u.set('q', sp.q);
    const qs = u.toString();
    return `/downloads${qs ? `?${qs}` : ''}`;
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'downloads_title') }]} />
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-extrabold">{t(lang, 'downloads_title')}</h1>
            <span className="badge ok">{rows.length} {t(lang, 'games_count')}</span>
          </div>
          <p className="mut mt-2">{t(lang, 'downloads_sub')}</p>
        </div>
        <form role="search" action="/downloads" method="get" className="flex gap-2">
          <input className="input" style={{ width: 220 }} name="q" defaultValue={sp.q ?? ''} placeholder={t(lang, 'search_placeholder')} aria-label={t(lang, 'search_placeholder')} />
          {platform ? <input type="hidden" name="platform" value={platform} /> : null}
          <button className="btn ghost small" type="submit">{t(lang, 'search_title')}</button>
        </form>
      </div>

      {/* Official GameVerse Android App APK v2.7.0 Banner */}
      <div
        className="panel glow mt-6 flex flex-wrap items-center justify-between gap-4 p-5"
        style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--green) 18%, var(--panel)), var(--panel-2))' }}
        data-testid="official-apk-banner"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge ok">ANDROID APK · v2.7.0</span>
            <span className="badge">215 KB · Signed</span>
          </div>
          <h2 className="mt-2 text-lg font-extrabold">📱 {t(lang, 'android_app_title')}</h2>
          <p className="mut tiny mt-1" style={{ maxWidth: 640 }}>{t(lang, 'android_app_sub')}</p>
        </div>
        <a className="btn green no-underline shrink-0" href="/dl/gameverse-2.7.0.apk" download="gameverse-2.7.0.apk">
          ⬇ {t(lang, 'android_app_btn')}
        </a>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <Link className={`chip ${!platform ? 'active' : ''}`} href={chip()}>{t(lang, 'chip_all')}</Link>
        <Link className={`chip ${platform === 'Android' ? 'active' : ''}`} href={chip('Android')}>{t(lang, 'chip_android')}</Link>
        <Link className={`chip ${platform === 'Windows' ? 'active' : ''}`} href={chip('Windows')}>{t(lang, 'chip_pc')}</Link>
        <Link className={`chip ${platform === 'Linux' ? 'active' : ''}`} href={chip('Linux')}>{t(lang, 'chip_linux')}</Link>
        <Link className={`chip ${platform === 'macOS' ? 'active' : ''}`} href={chip('macOS')}>{t(lang, 'chip_mac')}</Link>
      </div>

      {rows.length === 0 ? <p className="mut mt-6" data-testid="empty-results">{t(lang, 'empty_results')}</p> : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="downloads-grid">
          {rows.map((g) => (
            <article key={g.id} className="panel card-game">
              <Link href={`/games/${g.slug}`} aria-label={g.title}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <GameCover src={originalCover(g.cover_image)} alt={`${g.title} cover art`} width={640} height={360} loading="lazy" style={{ width: '100%', height: 148, objectFit: 'cover', display: 'block' }} />
              </Link>
              <div className="flex flex-1 flex-col gap-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-bold" style={{ fontSize: 15 }}><Link href={`/games/${g.slug}`} className="no-underline" style={{ color: 'var(--text)' }}>{g.title}</Link></h2>
                  <span className={`badge ${g.link_status === 'ok' ? 'ok' : g.link_status === 'broken' ? 'bad' : ''}`}>
                    {g.link_status === 'ok' ? t(lang, 'link_ok') : g.link_status === 'broken' ? t(lang, 'link_broken') : t(lang, 'link_unchecked')}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {g.platforms.slice(0, 4).map((p) => <span key={p} className="badge">{p}</span>)}
                  {g.version ? <span className="badge">{g.version}</span> : null}
                  {g.file_size_bytes ? <span className="badge">{fmtBytes(g.file_size_bytes)}</span> : null}
                </div>
                <div className="mt-auto pt-2">
                  <GameActions gameId={g.id} slug={g.slug} gameType="download" assets={g.download_assets} hasSource={!!g.download_url} lang={lang}
                    labels={{ play: t(lang, 'play_now'), download: t(lang, 'download'), fav: t(lang, 'add_favorite'), unfav: t(lang, 'remove_favorite'), report: t(lang, 'report'), reason: t(lang, 'report_reason'), submit: t(lang, 'submit'), signIn: t(lang, 'sign_in_hint') }} />
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
