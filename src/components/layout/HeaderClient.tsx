'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Lang } from '@/lib/i18n';

type Props = {
  lang: Lang;
  user: { email: string; username: string | null; role: 'user' | 'admin' } | null;
  labels: Record<string, string>;
};

function setCookie(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
}

export default function HeaderClient({ lang, user, labels }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [theme, setTheme] = useState<'dark' | 'light'>(typeof document === 'undefined' ? 'dark' : (document.documentElement.dataset.theme as 'dark' | 'light') ?? 'dark');

  const switchLang = (l: Lang) => { setCookie('gv_lang', l); router.refresh(); window.location.reload(); };
  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setCookie('gv_theme', next);
    document.documentElement.dataset.theme = next;
    setTheme(next);
  };

  /* lock body scroll while the drawer is open */
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  const signOut = async () => {
    await fetch('/api/auth/session', { method: 'DELETE' });
    window.location.reload();
  };

  const desktopNav = (
    <>
      <Link className="navlink" href="/games">{labels.games}</Link>
      <Link className="navlink" href="/games?type=play">{labels.browserGames}</Link>
      <Link className="navlink" href="/downloads">{labels.downloads}</Link>
      <Link className="navlink" href="/game-store">{labels.gameStore}</Link>
      <Link className="navlink" href="/store">{labels.store}</Link>
      <Link className="navlink" href="/original-games">{labels.originals}</Link>
      <Link className="navlink" href="/challenges">{labels.challenges}</Link>
      <Link className="navlink" href="/developers">{labels.developers}</Link>
      <Link className="navlink" href="/categories">{labels.categories}</Link>
      <Link className="navlink" href="/news">{labels.news}</Link>
      <Link className="navlink" href="/community">{labels.community}</Link>
    </>
  );

  /* Mobile drawer rows: 48px targets, 16px text, clear hierarchy */
  const row = (href: string, label: string) => (
    <Link key={href + label} className="mnav-row" href={href} onClick={() => setOpen(false)}>
      <span>{label}</span><span aria-hidden="true" className="mut flip-rtl">‹</span>
    </Link>
  );

  return (
    <div className="flex flex-1 items-center justify-end gap-3">
      <form className="hidden xl:block" role="search" action="/search">
        <input className="input" style={{ width: 220 }} name="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={labels.search} aria-label={labels.search} />
      </form>
      <nav className="hidden xl:flex items-center gap-4">{desktopNav}</nav>

      <div className="hidden xl:flex items-center gap-2">
        <select className="input" style={{ width: 64, padding: '6px 8px' }} aria-label={labels.language} value={lang} onChange={(e) => switchLang(e.target.value as Lang)}>
          <option value="en">EN</option><option value="ar">ع</option><option value="fr">FR</option><option value="es">ES</option><option value="pt-BR">PT</option><option value="tr">TR</option><option value="id">ID</option>
        </select>
        <button className="btn ghost small" onClick={toggleTheme} aria-label={labels.theme}>{theme === 'dark' ? labels.light : labels.dark}</button>
        {user ? (
          <>
            <Link className="navlink" href="/for-you">{labels.forYou}</Link>
            <Link className="navlink" href="/library">{labels.library}</Link>
            <Link className="navlink" href="/membership">{labels.membership}</Link>
            <Link className="navlink" href="/profile">{user.username ?? labels.profile}</Link>
            {user.role === 'admin' ? <Link className="btn small" href="/admin">{labels.admin}</Link> : null}
            <button className="btn ghost small" onClick={signOut}>{labels.signOut}</button>
          </>
        ) : (
          <Link className="btn small" href="/login">{labels.signIn}</Link>
        )}
      </div>

      {/* Mobile: animated hamburger, 44x44, never overlaps the logo (flex-none both sides) */}
      <button
        type="button"
        className="burger xl:hidden"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={open ? 'Close menu' : 'Open menu'}
        aria-controls="mobile-drawer"
      >
        <span /><span /><span />
      </button>

      {open && typeof document !== 'undefined' ? createPortal(
        <>
          <button type="button" className="mnav-backdrop xl:hidden" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div id="mobile-drawer" className="mnav-drawer xl:hidden" role="dialog" aria-modal="true" aria-label="Menu">
            <form role="search" action="/search" className="mnav-search">
              <input className="input" name="q" placeholder={labels.search} aria-label={labels.search} />
            </form>
            <nav className="mnav-list" aria-label="Main">
              {row('/', labels.home)}
              {row('/games', labels.games)}
              {row('/games?type=play', labels.browserGames)}
              {row('/downloads', labels.downloads)}
              {row('/game-store', labels.gameStore)}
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
              {row('/membership', labels.membership)}
              {row('/profile', user ? (user.username ?? labels.profile) : labels.profile)}
              {row('/support', 'Support')}
              {user?.role === 'admin' ? row('/admin', labels.admin) : null}
            </nav>
            <div className="mnav-foot">
              <select className="input" aria-label={labels.language} value={lang} onChange={(e) => switchLang(e.target.value as Lang)}>
                <option value="en">EN</option><option value="ar">ع</option><option value="fr">FR</option><option value="es">ES</option><option value="pt-BR">PT</option><option value="tr">TR</option><option value="id">ID</option>
              </select>
              <button className="btn ghost small" onClick={toggleTheme}>{theme === 'dark' ? labels.light : labels.dark}</button>
              {user
                ? <button className="btn ghost small" onClick={signOut}>{labels.signOut}</button>
                : <Link className="btn small" href="/login" onClick={() => setOpen(false)}>{labels.signIn}</Link>}
            </div>
          </div>
        </>,
        document.body
      ) : null}
    </div>
  );
}
