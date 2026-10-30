'use client';
import { useState } from 'react';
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

  const signOut = async () => {
    await fetch('/api/auth/session', { method: 'DELETE' });
    window.location.reload();
  };

  const nav = (
    <>
      <Link className="navlink" href="/games">{labels.games}</Link>
      <Link className="navlink" href="/games?type=play">{labels.browserGames}</Link>
      <Link className="navlink" href="/downloads">{labels.downloads}</Link>
      <Link className="navlink" href="/store">{labels.store}</Link>
      <Link className="navlink" href="/original-games">{labels.originals}</Link>
      <Link className="navlink" href="/challenges">{labels.challenges}</Link>
      <Link className="navlink" href="/developers">{labels.developers}</Link>
      <Link className="navlink" href="/categories">{labels.categories}</Link>
      <Link className="navlink" href="/news">{labels.news}</Link>
      <Link className="navlink" href="/community">{labels.community}</Link>
    </>
  );

  return (
    <div className="flex flex-1 items-center justify-end gap-3">
      <form className="hidden md:block" role="search" action="/search">
        <input className="input" style={{ width: 220 }} name="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={labels.search} aria-label={labels.search} />
      </form>
      <nav className="hidden md:flex items-center gap-4">{nav}</nav>

      <div className="hidden md:flex items-center gap-2">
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

      <button className="btn ghost small md:hidden" style={{ minWidth: 44, minHeight: 44 }} onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu">☰</button>
      {open ? (
        <div className="panel absolute inset-x-2 top-16 z-50 p-4 flex flex-col gap-1 md:hidden" style={{ maxHeight: 'calc(100vh - 80px)', overflowY: 'auto' }}>
          <form role="search" action="/search" className="mb-2">
            <input className="input" name="q" placeholder={labels.search} aria-label={labels.search} />
          </form>
          {nav}
          {user ? <Link className="navlink" href="/for-you">{labels.forYou}</Link> : null}
          {user ? <Link className="navlink" href="/library">{labels.library}</Link> : null}
          <Link className="navlink" href="/membership">{labels.membership}</Link>
          <Link className="navlink" href="/profile">{user ? (user.username ?? labels.profile) : labels.profile}</Link>
          <Link className="navlink" href="/support">Support</Link>
          <div className="mt-2 flex gap-2">
            <select className="input" aria-label={labels.language} value={lang} onChange={(e) => switchLang(e.target.value as Lang)}>
              <option value="en">EN</option><option value="ar">ع</option><option value="fr">FR</option><option value="es">ES</option><option value="pt-BR">PT</option><option value="tr">TR</option><option value="id">ID</option>
            </select>
            <button className="btn ghost small" onClick={toggleTheme}>{theme === 'dark' ? labels.light : labels.dark}</button>
          </div>
          {user ? (
            <>
              {user.role === 'admin' ? <Link className="btn small mt-2" href="/admin">{labels.admin}</Link> : null}
              <button className="btn ghost small mt-2" onClick={signOut}>{labels.signOut}</button>
            </>
          ) : (
            <Link className="btn small mt-2" href="/login">{labels.signIn}</Link>
          )}
        </div>
      ) : null}
    </div>
  );
}
