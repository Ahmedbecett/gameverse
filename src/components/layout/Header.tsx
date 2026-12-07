import Link from 'next/link';
import { prefs } from '@/lib/prefs';
import { currentUser } from '@/lib/auth';
import { membershipFor } from '@/lib/membership';
import { unreadNotificationCount } from '@/lib/community';
import { t } from '@/lib/i18n';
import HeaderClient from './HeaderClient';
import BrandLogo from './BrandLogo';

export const dynamic = 'force-dynamic';

export default async function Header() {
  const { lang, theme } = await prefs();
  const user = await currentUser();
  const [membership, unread] = user
    ? await Promise.all([
        membershipFor(user).catch(() => ({ tier: 'free' as const })),
        unreadNotificationCount(user.id).catch(() => 0)
      ])
    : [{ tier: 'free' as const }, 0];

  return (
    <header className="site-header sticky top-0 z-40 border-b">
      <div className="site-header-inner mx-auto max-w-7xl px-4">
        <Link href="/" className="brand-link" aria-label="GameVerse home">
          <BrandLogo size={34} />
          <span className="brand-wordmark">
            Game<span className="brand-wordmark-accent">Verse</span>
          </span>
        </Link>
        <HeaderClient
          lang={lang}
          initialTheme={theme}
          user={user ? { email: user.email, username: user.username, role: user.role, tier: membership.tier, unread } : null}
          labels={{
            home: t(lang, 'nav_home'), games: t(lang, 'nav_games'), downloads: t(lang, 'nav_downloads'),
            originals: t(lang, 'nav_originals'), profile: t(lang, 'nav_profile'), admin: t(lang, 'nav_admin'),
            categories: t(lang, 'categories'), news: t(lang, 'nav_news'), forYou: t(lang, 'nav_for_you'),
            challenges: t(lang, 'nav_challenges'), developers: t(lang, 'nav_dev'), browserGames: t(lang, 'nav_browser'),
            store: t(lang, 'nav_store'), gameStore: t(lang, 'nav_game_store'), cart: t(lang, 'cart_title'),
            library: t(lang, 'nav_library'), membership: t(lang, 'nav_membership'),
            community: t(lang, 'nav_community'), notifications: t(lang, 'notifications_title'),
            more: t(lang, 'nav_more'), support: t(lang, 'footer_support'),
            search: t(lang, 'search_placeholder'), signIn: t(lang, 'enter_login'), signOut: t(lang, 'sign_out'),
            language: t(lang, 'language'), theme: t(lang, 'theme'), dark: t(lang, 'dark'), light: t(lang, 'light')
          }}
        />
      </div>
    </header>
  );
}
