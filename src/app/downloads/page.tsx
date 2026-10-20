import type { Metadata } from 'next';
import { listGames } from '@/lib/games';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import GameActions from '@/components/games/GameActions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Downloads', description: 'Official installers for open-source games, verified links, real versions and sizes.', alternates: { canonical: '/downloads' } };

const fmtBytes = (n?: number) => (n ? `${(n / 1048576).toFixed(1)} MB` : '');

export default async function DownloadsPage() {
  const { lang } = await prefs();
  const games = await listGames({ type: 'download', limit: 24 });
  const both = await listGames({ type: 'both', limit: 24 });
  const rows = [...games, ...both];
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-extrabold">{t(lang, 'downloads_title')}</h1>
      <p className="mut mt-2">{t(lang, 'downloads_sub')}</p>
      <div className="mt-6 flex flex-col gap-5">
        {rows.map((g) => (
          <article key={g.id} className="panel p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold">{g.title}</h2>
              <div className="flex gap-2">
                <span className="badge">{g.version || '—'}</span>
                <span className="badge">{fmtBytes(g.file_size_bytes ?? undefined)}</span>
                <span className="badge">{g.released_at ? new Date(g.released_at).toISOString().slice(0, 10) : '—'}</span>
                <span className={`badge ${g.link_status === 'ok' ? 'ok' : g.link_status === 'broken' ? 'bad' : ''}`}>
                  {g.link_status === 'ok' ? t(lang, 'link_ok') : g.link_status === 'broken' ? t(lang, 'link_broken') : t(lang, 'link_unchecked')}
                </span>
              </div>
            </div>
            <p className="mut tiny mt-2">{g.description}</p>
            <p className="mut tiny mt-1"><strong>{t(lang, 'requirements')}:</strong> {g.requirements || '—'} · <strong>{t(lang, 'license')}:</strong> {g.license_type}</p>
            <div className="mt-3">
              <GameActions gameId={g.id} slug={g.slug} gameType="download" assets={g.download_assets} lang={lang}
                labels={{ play: t(lang, 'play_now'), download: t(lang, 'download'), fav: t(lang, 'add_favorite'), unfav: t(lang, 'remove_favorite'), report: t(lang, 'report'), reason: t(lang, 'report_reason'), submit: t(lang, 'submit'), signIn: t(lang, 'sign_in_hint') }} />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
