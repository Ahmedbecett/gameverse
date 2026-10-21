import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getGame } from '@/lib/games';
import { currentUser } from '@/lib/auth';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { site } from '@/lib/seo';
import GameCanvas from '@/components/games/GameCanvas';
import AuthPanel from '@/components/auth/AuthPanel';
import AdSlot from '@/components/ads/AdSlot';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const g = await getGame(slug);
  if (!g || g.status !== 'published' || g.game_type === 'download') return { robots: { index: false, follow: false } };
  return { title: `Play ${g.title}`, description: g.description, alternates: { canonical: `/play/${g.slug}` } };
}

export default async function PlayPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = await getGame(slug);
  if (!g || g.status !== 'published' || g.game_type === 'download') notFound();
  const { lang } = await prefs();
  const user = await currentUser();
  const labels = {
    score: t(lang, 'score'), restart: t(lang, 'restart'), pause: t(lang, 'pause'), fullscreen: t(lang, 'fullscreen'),
    game_over: t(lang, 'game_over'), loading: t(lang, 'loading_game'), failed: t(lang, 'game_failed'), controls: t(lang, 'controls')
  };
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <nav className="tiny mut mb-3" aria-label="Breadcrumb">
        <Link className="navlink" href="/">{t(lang, 'nav_home')}</Link> / <Link className="navlink" href="/games">{t(lang, 'nav_games')}</Link> / <Link className="navlink" href={`/games/${g.slug}`}>{g.title}</Link>
      </nav>
      <h1 className="text-2xl font-extrabold">{g.title}</h1>
      <p className="mut tiny mt-1">{g.description}</p>
      <div className="mt-4">
        {!user ? (
          /* Entry gate: registered Google account + solved robot check before any game runs. */
          <div className="panel glow mx-auto max-w-md p-6" data-testid="play-gate">
            <h2 className="text-lg font-bold">{t(lang, 'gate_title')}</h2>
            <p className="mut tiny mt-2">{t(lang, 'gate_sub')}</p>
            <div className="mt-4">
              <AuthPanel labels={{ google: t(lang, 'sign_in_google'), captcha: t(lang, 'captcha_label'), phone: t(lang, 'phone_label'), send: t(lang, 'phone_send'), verify: t(lang, 'phone_verify'), or: t(lang, 'phone_or'), orMail: t(lang, 'email_or'), mail: t(lang, 'email_label'), mailSend: t(lang, 'email_send'), hint: t(lang, 'captcha_hint') }} />
            </div>
          </div>
        ) : g.play_kind === 'original' && g.engine ? (
          <GameCanvas engineKey={g.engine} slug={g.slug} instructions={g.instructions} labels={labels} touch={g.engine === 'pixel-trail' || g.engine === 'neon-lane'} />
        ) : g.play_kind === 'external' && g.play_url ? (
          /* External HTML5 games run in a fully sandboxed frame: no same-origin access,
             no cookies, no popups — isolated from the GameVerse session by design. */
          <iframe
            title={g.title}
            src={g.play_url}
            sandbox="allow-scripts allow-pointer-lock"
            referrerPolicy="no-referrer"
            style={{ width: '100%', aspectRatio: '16 / 9', border: '1px solid var(--line)', borderRadius: 12, background: '#070b18' }}
            allow="fullscreen"
          />
        ) : null}
      </div>
      <AdSlot slot="play_below" />
      <p className="mut tiny mt-4">
        <Link className="navlink" href={`/games/${g.slug}`}>← {g.title}: {t(lang, 'reviews')} & {t(lang, 'similar')}</Link>
      </p>
      <p className="mut tiny" style={{ display: 'none' }}>{site.url}</p>
    </div>
  );
}
