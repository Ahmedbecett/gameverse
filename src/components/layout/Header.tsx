import Link from 'next/link';
import { prefs } from '@/lib/prefs';
import { currentUser } from '@/lib/auth';
import { t } from '@/lib/i18n';
import HeaderClient from './HeaderClient';

export const dynamic = 'force-dynamic';

export default async function Header() {
  const { lang } = await prefs();
  const user = await currentUser();
  return (
    <header className="sticky top-0 z-40 border-b" style={{ borderColor: 'var(--line)', background: 'color-mix(in srgb, var(--bg) 82%, transparent)', backdropFilter: 'blur(10px)' }}>
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 no-underline" aria-label="GameVerse home">
          <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <rect x="2" y="8" width="28" height="17" rx="8" fill="url(#gvl)" />
            <circle cx="11" cy="16.5" r="2.2" fill="#0b1122" />
            <circle cx="21.5" cy="14" r="1.7" fill="#0b1122" />
            <circle cx="24.5" cy="18.5" r="1.7" fill="#0b1122" />
            <defs>
              <linearGradient id="gvl" x1="0" y1="0" x2="32" y2="32">
                <stop stopColor="#38bdf8" /><stop offset="1" stopColor="#a855f7" />
              </linearGradient>
            </defs>
          </svg>
          <span className="text-lg font-extrabold tracking-tight">
            Game<span style={{ color: 'var(--violet)' }}>Verse</span>
          </span>
        </Link>
        <HeaderClient
          lang={lang}
          user={user ? { email: user.email, username: user.username, role: user.role } : null}
          labels={{
            home: t(lang, 'nav_home'), games: t(lang, 'nav_games'), downloads: t(lang, 'nav_downloads'),
            originals: t(lang, 'nav_originals'), profile: t(lang, 'nav_profile'), admin: t(lang, 'nav_admin'),
            categories: t(lang, 'categories'), news: t(lang, 'nav_news'), forYou: t(lang, 'nav_for_you'),
            challenges: t(lang, 'nav_challenges'), developers: t(lang, 'nav_dev'),
            store: t(lang, 'nav_store'), library: t(lang, 'nav_library'), membership: t(lang, 'nav_membership'), community: t(lang, 'nav_community'),
            search: t(lang, 'search_placeholder'), signIn: t(lang, 'enter_login'), signOut: t(lang, 'sign_out'),
            language: t(lang, 'language'), theme: t(lang, 'theme'), dark: t(lang, 'dark'), light: t(lang, 'light')
          }}
        />
      </div>
    </header>
  );
}
