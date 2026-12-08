import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getGame } from '@/lib/games';
import { currentUser } from '@/lib/auth';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { site } from '@/lib/seo';
import GameCanvas from '@/components/games/GameCanvas';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const g = await getGame(slug);
  if (!g || g.status !== 'published' || g.game_type === 'download') return { robots: { index: false, follow: false } };
  return { title: `Play ${g.title}`, description: g.description, alternates: { canonical: `/games/${g.slug}` }, robots: { index: false, follow: true } };
}

const fmtBytes = (n: number | null) => (n ? `${(n / 1048576).toFixed(1)} MB` : '');

export default async function PlayPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await currentUser();
  const g = await getGame(slug);
  if (!g || g.status !== 'published' || g.game_type === 'download') notFound();
  const { lang } = await prefs();
  const labels = {
    score: t(lang, 'score'), restart: t(lang, 'restart'), pause: t(lang, 'pause'), fullscreen: t(lang, 'fullscreen'),
    game_over: t(lang, 'game_over'), loading: t(lang, 'loading_game'), failed: t(lang, 'game_failed'), controls: t(lang, 'controls'), sound: t(lang, 'sound'), ach_unlocked: t(lang, 'ach_unlocked'), lang
  };
  const keys = (g.instructions ?? '').split(/[,·;|]/).map((k) => k.trim()).filter((k) => k.length > 0 && k.length <= 42).slice(0, 4);
  const plays = Number(g.play_count ?? 0);
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <nav className="tiny mut mb-3" aria-label="Breadcrumb">
        <Link className="navlink" href="/">{t(lang, 'nav_home')}</Link> / <Link className="navlink" href="/games">{t(lang, 'nav_games')}</Link> / <Link className="navlink" href={`/games/${g.slug}`}>{g.title}</Link>
      </nav>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">{g.title}</h1>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="badge ok">{t(lang, 'live_tag')}</span>
            {g.category_name ? <span className="badge">{g.category_name}</span> : null}
            {g.platforms.map((p) => <span key={p} className="badge">{p}</span>)}
            <span className="badge">{plays} {t(lang, 'play_sessions')}</span>
          </div>
        </div>
        <Link className="btn ghost small" href={`/games/${g.slug}`}>{t(lang, 'game_details')}</Link>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_300px]">
        <div id="game">
          {g.play_kind === 'original' && g.engine ? (
            <GameCanvas
              engineKey={g.engine}
              slug={g.slug}
              instructions={g.instructions}
              labels={labels}
              signedIn={Boolean(user)}
              touch={['pixel-trail', 'neon-lane', 'pixel-peaks', 'star-siege', 'meteor-catch', 'tokyo-drift', 'cyber-striker', 'iron-vanguard', 'neon-snake', 'quantum-fall', 'volt-hopper', 'paddle-clash', 'neon-runner', 'mole-mayhem', 'beat-drop', 'labyrinth-escape', 'sky-stack', 'coral-drift', 'glyph-forge', 'orb-defense', 'chess-tactics', 'ice-break', 'rally-points', 'zombie-block', 'dots-link', 'astro-miner', 'fruit-slicer', 'tower-king', 'hex-bonds', 'phantom-heist', 'cookie-click', 'laser-grid', 'kart-rush', 'space-farm', 'neon-mines', 'boss-rush-arena', 'deep-dive', 'memory-flux', 'siege-archer', 'snake-pit', 'star-lanes', 'cargo-drop', 'ninja-wall', 'quiz-blitz', 'pipe-dreams', 'meteor-miner', 'word-forge', 'sky-courier', 'stack-king', 'bubble-raid', 'orb-weaver', 'void-runner-3d', 'asteroid-drift-3d', 'tower-blocks-3d', 'rune-collect', 'tap-titan', 'hex-path', 'blaster-bay', 'fruit-fall', 'sky-stack-deluxe', 'circuit-logic', 'pirate-plunder', 'maze-munch', 'rocket-ride', 'lantern-light', 'dune-drifter', 'slot-royale', 'hex-blast', 'avalanche-ace', 'prism-plumber', 'cloud-hopper', 'robo-rescue', 'candy-cascade', 'sub-siege', 'neon-racer', 'idol-island', 'frost-frenzy', 'orbit-ops', 'dungeon-dash', 'brick-breaker', 'star-caster', 'bloom-battle', 'word-wright', 'megalodon', 'rail-runner', 'tap-temple', 'lava-leap', 'space-trader', 'pinball-punk', 'echo-cave', 'sky-salvage', 'cipher-shock', 'koi-pond', 'metro-merge'].includes(g.engine ?? '')}
            />
          ) : g.play_kind === 'external' && g.play_url ? (
            <iframe
              title={g.title}
              src={g.play_url}
              sandbox="allow-scripts allow-pointer-lock"
              referrerPolicy="no-referrer"
              style={{ width: '100%', aspectRatio: '16 / 9', border: '1px solid var(--line)', borderRadius: 12, background: '#070b18' }}
              allow="fullscreen"
            />
          ) : null}
          {!user ? (
            <p className="mut tiny mt-3">
              {t(lang, 'sign_in_hint')}{' '}
              <Link className="navlink" style={{ color: 'var(--electric)' }} href={`/login?next=${encodeURIComponent(`/play/${g.slug}`)}`}>
                {t(lang, 'sign_in')} →
              </Link>
            </p>
          ) : null}
        </div>

        <aside className="flex flex-col gap-4">
          <section className="panel p-4">
            <h2 className="font-bold" style={{ fontSize: 14 }}>{t(lang, 'game_info')}</h2>
            <table className="table mt-2">
              <tbody>
                <tr><th>{t(lang, 'developer')}</th><td>{g.developer || '—'}</td></tr>
                {g.publisher ? <tr><th>{t(lang, 'publisher')}</th><td>{g.publisher}</td></tr> : null}
                <tr><th>{t(lang, 'side_cats')}</th><td>{g.category_name || '—'}</td></tr>
                <tr><th>{t(lang, 'version')}</th><td>{g.version || '—'}</td></tr>
                <tr><th>{t(lang, 'size')}</th><td>{fmtBytes(g.file_size_bytes) || '—'}</td></tr>
                <tr>
                  <th>{t(lang, 'source')}</th>
                  <td>
                    <span className={`badge ${g.link_status === 'ok' ? 'ok' : g.link_status === 'broken' ? 'bad' : ''}`}>
                      {g.link_status === 'ok' ? t(lang, 'link_ok') : g.link_status === 'broken' ? t(lang, 'link_broken') : t(lang, 'link_unchecked')}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </section>
          <section className="panel p-4">
            <h2 className="font-bold" style={{ fontSize: 14 }}>{t(lang, 'controls_panel')}</h2>
            {keys.length === 0 ? <p className="mut tiny mt-2">—</p> : (
              <div className="mt-3 flex flex-wrap gap-2">
                {keys.map((k) => (
                  <kbd key={k} className="badge" style={{ fontFamily: 'inherit', padding: '6px 10px', background: 'var(--bg-soft)', boxShadow: '0 2px 0 var(--line)' }}>{k}</kbd>
                ))}
              </div>
            )}
            <p className="mut tiny mt-3">{g.instructions || '—'}</p>
          </section>
          <p className="mut tiny">
            <Link className="navlink" href={`/games/${g.slug}`}>← {g.title}: {t(lang, 'reviews')} & {t(lang, 'similar')}</Link>
          </p>
        </aside>
      </div>
      <p className="mut tiny" style={{ display: 'none' }}>{site.url}</p>
    </div>
  );
}
