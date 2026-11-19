import Link from 'next/link';
import { prefs } from '@/lib/prefs';
import { currentUser } from '@/lib/auth';
import { t } from '@/lib/i18n';
import HeaderClient from './HeaderClient';
import BrandLogo from './BrandLogo';

export const dynamic = 'force-dynamic';

export default async function Header() {
  const { lang } = await prefs();
  const user = await currentUser();
  return (
    <header className="sticky top-0 z-40 border-b" style={{ borderColor: 'var(--line)', background: 'color-mix(in srgb, var(--bg) 82%, transparent)', backdropFilter: 'blur(10px)' }}>
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
        <Link href="/" className="flex items-center no-underline" style={{ gap: 12 }} aria-label="GameVerse home">
          <BrandLogo size={30} />
          {/* v3 wordmark: airy tracking + visible seam between the two parts so it never reads cramped */}
          <span className="font-extrabold" style={{ fontSize: 19, letterSpacing: '.045em', whiteSpace: 'nowrap', lineHeight: 1.15 }}>
            Game<span style={{ color: 'var(--brand)', marginInlineStart: 2 }}>Verse</span>
          </span>
        </Link>
        <HeaderClient
          lang={lang}
          user={user ? { email: user.email, username: user.username, role: user.role } : null}
          labels={{
            home: t(lang, 'nav_home'), games: t(lang, 'nav_games'), downloads: t(lang, 'nav_downloads'),
            originals: t(lang, 'nav_originals'), profile: t(lang, 'nav_profile'), admin: t(lang, 'nav_admin'),
            categories: t(lang, 'categories'), news: t(lang, 'nav_news'), forYou: t(lang, 'nav_for_you'),
            challenges: t(lang, 'nav_challenges'), developers: t(lang, 'nav_dev'), browserGames: t(lang, 'nav_browser'),
            store: t(lang, 'nav_store'), gameStore: t(lang, 'nav_game_store'), library: t(lang, 'nav_library'), membership: t(lang, 'nav_membership'), community: t(lang, 'nav_community'),
            search: t(lang, 'search_placeholder'), signIn: t(lang, 'enter_login'), signOut: t(lang, 'sign_out'),
            language: t(lang, 'language'), theme: t(lang, 'theme'), dark: t(lang, 'dark'), light: t(lang, 'light')
          }}
        />
      </div>
    </header>
  );
}
