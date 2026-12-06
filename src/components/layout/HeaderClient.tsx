'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { Lang } from '@/lib/i18n';
import CartBadgeLink from '@/components/store/CartBadgeLink';
import MemberBadge from '@/components/membership/MemberBadge';

type Props = {
  lang: Lang;
  initialTheme: 'dark' | 'light';
  user: { email: string; username: string | null; role: 'user' | 'admin'; tier?: string; unread?: number } | null;
  labels: Record<string, string>;
};

function setCookie(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
}

function SearchIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function ChevronDown({ open }: { open: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ transition: 'transform .18s ease', transform: open ? 'rotate(180deg)' : 'none', flexShrink: 0 }}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function ThemeIcon({ theme }: { theme: 'dark' | 'light' }) {
  return theme === 'dark' ? (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  ) : (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

export default function HeaderClient({ lang, initialTheme, user, labels }: Props) {
  const router = useRouter();
  const pathname = usePathname() ?? '/';
  const [open, setOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState('');
  const [theme, setTheme] = useState<'dark' | 'light'>(initialTheme);

  const moreRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const switchLang = (l: Lang) => {
    setCookie('gv_lang', l);
    router.refresh();
    window.location.reload();
  };

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setCookie('gv_theme', next);
    document.documentElement.dataset.theme = next;
    setTheme(next);
  };

  /* Close open menus whenever the route changes */
  useEffect(() => {
    setOpen(false);
    setMoreOpen(false);
    setAccountOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  /* Lock body scroll while mobile drawer is open */
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  /* Unlock drawer automatically if viewport widens to desktop */
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => { if (e.matches) setOpen(false); };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  /* Close dropdowns on outside click or Escape */
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (moreRef.current && !moreRef.current.contains(target)) setMoreOpen(false);
      if (accountRef.current && !accountRef.current.contains(target)) setAccountOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreOpen(false);
        setAccountOpen(false);
        setSearchOpen(false);
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus();
  }, [searchOpen]);

  const signOut = async () => {
    await fetch('/api/auth/session', { method: 'DELETE' });
    window.location.reload();
  };

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    const base = href.split('?')[0];
    return pathname === base || pathname.startsWith(`${base}/`);
  };

  const primaryLinks = [
    { href: '/games', label: labels.games },
    { href: '/downloads', label: labels.downloads },
    { href: '/store', label: labels.store },
    { href: '/original-games', label: labels.originals },
    { href: '/community', label: labels.community }
  ];

  const secondaryLinks = [
    { href: '/games?type=play', label: labels.browserGames },
    { href: '/challenges', label: labels.challenges },
    { href: '/categories', label: labels.categories },
    { href: '/news', label: labels.news },
    { href: '/developers', label: labels.developers }
  ];

  const moreActive = ['/challenges', '/categories', '/news', '/developers'].some((p) => isActive(p));
  const chev = lang === 'ar' ? '‹' : '›';
  const displayName = user?.username ?? labels.profile;
  const initial = (user?.username ?? user?.email ?? 'G').slice(0, 1).toUpperCase();

  const row = (href: string, label: string) => (
    <Link
      key={href + label}
      className="mnav-row"
      href={href}
      aria-current={isActive(href) && !href.includes('?') ? 'page' : undefined}
      onClick={() => setOpen(false)}
    >
      <span>{label}</span>
      <span aria-hidden="true" className="mut">{chev}</span>
    </Link>
  );

  return (
    <div className="hdr-body">
      {/* Desktop primary navigation (1024px+) — kept compact so links never crowd or touch the brand corner */}
      <nav className="hdr-nav" aria-label="Main">
        {primaryLinks.map((item) => (
          <Link
            key={item.href}
            className="nav-item"
            href={item.href}
            aria-current={isActive(item.href) ? 'page' : undefined}
          >
            {item.label}
          </Link>
        ))}

        <div className="nav-dd" ref={moreRef}>
          <button
            type="button"
            className={`nav-item nav-dd-trigger${moreActive ? ' is-active' : ''}`}
            aria-expanded={moreOpen}
            aria-haspopup="menu"
            onClick={() => { setMoreOpen((v) => !v); setAccountOpen(false); }}
          >
            <span>{labels.more}</span>
            <ChevronDown open={moreOpen} />
          </button>
          <div className={`nav-dd-menu${moreOpen ? ' is-open' : ''}`} role="menu" aria-hidden={!moreOpen}>
            {secondaryLinks.map((item) => (
              <Link
                key={item.href}
                role="menuitem"
                className="nav-dd-item"
                href={item.href}
                aria-current={isActive(item.href) && !item.href.includes('?') ? 'page' : undefined}
                onClick={() => setMoreOpen(false)}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </nav>

      {/* Trailing controls (anchored at end corner) */}
      <div className="hdr-actions">
        {/* Inline search: tablet (768-1023px) & wide desktop (1280px+) where ample horizontal room exists */}
        <form className="hdr-search-inline" role="search" action="/search">
          <span className="hdr-search-ico" aria-hidden="true"><SearchIcon size={15} /></span>
          <input
            className="input hdr-search-input"
            name="q"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={labels.search}
            aria-label={labels.search}
          />
        </form>

        {/* Expandable search toggle: mobile (<768px) & compact desktop (1024-1279px) */}
        <button
          type="button"
          className="hdr-icon-btn hdr-search-toggle"
          onClick={() => { setSearchOpen((v) => !v); setMoreOpen(false); setAccountOpen(false); setOpen(false); }}
          aria-expanded={searchOpen}
          aria-label={labels.search}
          title={labels.search}
        >
          <SearchIcon size={17} />
        </button>

        {/* Tablet & desktop utilities (768px+) */}
        <div className="hdr-utils">
          <select
            className="input hdr-lang"
            aria-label={labels.language}
            value={lang}
            onChange={(e) => switchLang(e.target.value as Lang)}
          >
            <option value="en">EN</option>
            <option value="ar">ع</option>
            <option value="fr">FR</option>
            <option value="es">ES</option>
            <option value="pt-BR">PT</option>
            <option value="tr">TR</option>
            <option value="id">ID</option>
          </select>

          <button
            type="button"
            className="hdr-icon-btn"
            onClick={toggleTheme}
            aria-label={`${labels.theme}: ${theme === 'dark' ? labels.light : labels.dark}`}
            title={theme === 'dark' ? labels.light : labels.dark}
          >
            <ThemeIcon theme={theme} />
          </button>

          <CartBadgeLink label={labels.cart || 'Cart'} compact />

          {user ? (
            <Link
              href="/notifications"
              className="hdr-icon-btn relative"
              aria-label={labels.notifications || 'Notifications'}
              title={labels.notifications || 'Notifications'}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              </svg>
              {(user.unread ?? 0) > 0 ? (
                <span
                  style={{
                    position: 'absolute',
                    top: -4,
                    insetInlineEnd: -4,
                    minWidth: 17,
                    height: 17,
                    padding: '0 4px',
                    borderRadius: 999,
                    background: 'var(--violet)',
                    color: '#fff',
                    fontSize: 10,
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    lineHeight: 1
                  }}
                >
                  {user.unread}
                </span>
              ) : null}
            </Link>
          ) : null}

          {user ? (
            <div className="nav-dd" ref={accountRef}>
              <button
                type="button"
                className="account-btn"
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                onClick={() => { setAccountOpen((v) => !v); setMoreOpen(false); }}
              >
                <span className="account-avatar" aria-hidden="true">{initial}</span>
                <span className="account-name">{displayName}</span>
                <MemberBadge tier={user.tier} />
                <ChevronDown open={accountOpen} />
              </button>
              <div className={`nav-dd-menu nav-dd-end${accountOpen ? ' is-open' : ''}`} role="menu" aria-hidden={!accountOpen}>
                <div className="nav-dd-head">
                  <div className="flex items-center gap-1.5">
                    <span className="block truncate font-bold" style={{ fontSize: 13 }}>{displayName}</span>
                    <MemberBadge tier={user.tier} />
                  </div>
                  <span className="mut block truncate" style={{ fontSize: 11.5 }}>{user.email}</span>
                </div>
                <Link role="menuitem" className="nav-dd-item" href="/for-you" onClick={() => setAccountOpen(false)}>{labels.forYou}</Link>
                <Link role="menuitem" className="nav-dd-item" href="/library" onClick={() => setAccountOpen(false)}>{labels.library}</Link>
                <Link role="menuitem" className="nav-dd-item" href="/membership" onClick={() => setAccountOpen(false)}>{labels.membership}</Link>
                <Link role="menuitem" className="nav-dd-item" href="/notifications" onClick={() => setAccountOpen(false)}>
                  {labels.notifications}{(user.unread ?? 0) > 0 ? ` (${user.unread})` : ''}
                </Link>
                <Link role="menuitem" className="nav-dd-item" href="/profile" onClick={() => setAccountOpen(false)}>{labels.profile}</Link>
                {user.role === 'admin' ? (
                  <Link role="menuitem" className="nav-dd-item nav-dd-accent" href="/admin" onClick={() => setAccountOpen(false)}>{labels.admin}</Link>
                ) : null}
                <div className="nav-dd-sep" role="separator" />
                <button type="button" role="menuitem" className="nav-dd-item nav-dd-btn" onClick={signOut}>
                  {labels.signOut}
                </button>
              </div>
            </div>
          ) : (
            <Link className="btn small hdr-signin" href="/login">{labels.signIn}</Link>
          )}
        </div>

        {/* Mobile & tablet hamburger (<1024px) */}
        <button
          type="button"
          className="burger"
          onClick={() => { setOpen((v) => !v); setSearchOpen(false); }}
          aria-expanded={open}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-controls="mobile-drawer"
        >
          <span /><span /><span />
        </button>
      </div>

      {/* Expandable search strip right beneath header (mobile & compact desktop) */}
      {searchOpen && typeof document !== 'undefined' ? createPortal(
        <>
          <button
            type="button"
            className="hdr-search-backdrop"
            aria-label="Close search"
            onClick={() => setSearchOpen(false)}
          />
          <div className="hdr-search-bar" role="dialog" aria-label={labels.search}>
            <form role="search" action="/search" className="mx-auto flex max-w-2xl items-center gap-2 px-4 py-3">
              <div className="relative flex-1">
                <span className="hdr-search-ico" aria-hidden="true"><SearchIcon size={16} /></span>
                <input
                  ref={searchInputRef}
                  className="input hdr-search-input"
                  name="q"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={labels.search}
                  aria-label={labels.search}
                />
              </div>
              <button type="submit" className="btn small shrink-0">{labels.search.replace(/…|\.\.\./g, '').trim() || 'Go'}</button>
            </form>
          </div>
        </>,
        document.body
      ) : null}

      {/* Mobile & tablet slide-down drawer (<1024px) */}
      {open && typeof document !== 'undefined' ? createPortal(
        <>
          <button type="button" className="mnav-backdrop" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div id="mobile-drawer" className="mnav-drawer" role="dialog" aria-modal="true" aria-label="Menu">
            <form role="search" action="/search" className="mnav-search">
              <div className="relative">
                <span className="hdr-search-ico" aria-hidden="true"><SearchIcon size={16} /></span>
                <input className="input hdr-search-input" name="q" placeholder={labels.search} aria-label={labels.search} />
              </div>
            </form>
            <nav className="mnav-list" aria-label="Main">
              {row('/', labels.home)}
              {row('/games', labels.games)}
              {row('/games?type=play', labels.browserGames)}
              {row('/downloads', labels.downloads)}
              {row('/store', labels.store)}
              {row('/original-games', labels.originals)}
              {row('/challenges', labels.challenges)}
              {row('/community', labels.community)}
              {row('/news', labels.news)}
              {row('/developers', labels.developers)}
              {row('/categories', labels.categories)}
            </nav>
            <p className="mnav-head">{labels.profile}</p>
            <nav className="mnav-list" aria-label="Account">
              {user ? row('/for-you', labels.forYou) : null}
              {user ? row('/library', labels.library) : null}
              {row('/cart', labels.cart || 'Cart')}
              {user ? row('/notifications', `${labels.notifications || 'Notifications'}${(user.unread ?? 0) > 0 ? ` (${user.unread})` : ''}`) : null}
              {row('/membership', labels.membership)}
              {row('/profile', user ? displayName : labels.profile)}
              {row('/support', labels.support)}
              {user?.role === 'admin' ? row('/admin', labels.admin) : null}
            </nav>
            <div className="mnav-foot">
              <select
                className="input mnav-lang"
                aria-label={labels.language}
                value={lang}
                onChange={(e) => switchLang(e.target.value as Lang)}
              >
                <option value="en">EN — English</option>
                <option value="ar">ع — العربية</option>
                <option value="fr">FR — Français</option>
                <option value="es">ES — Español</option>
                <option value="pt-BR">PT — Português</option>
                <option value="tr">TR — Türkçe</option>
                <option value="id">ID — Indonesia</option>
              </select>
              <button type="button" className="btn ghost small" onClick={toggleTheme}>
                <ThemeIcon theme={theme} />
                <span>{theme === 'dark' ? labels.light : labels.dark}</span>
              </button>
              {user
                ? <button type="button" className="btn ghost small" onClick={signOut}>{labels.signOut}</button>
                : <Link className="btn small" href="/login" onClick={() => setOpen(false)}>{labels.signIn}</Link>}
            </div>
          </div>
        </>,
        document.body
      ) : null}
    </div>
  );
}
