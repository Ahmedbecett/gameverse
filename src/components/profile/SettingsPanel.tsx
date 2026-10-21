'use client';
import { useState } from 'react';
import type { Lang } from '@/lib/i18n';

type Labels = { language: string; theme: string; dark: string; light: string; signOut: string };

/* Account settings widget: language + theme (cookie prefs) and real session sign-out. */
export default function SettingsPanel({ lang, labels }: { lang: Lang; labels: Labels }) {
  const [theme, setTheme] = useState<'dark' | 'light'>(typeof document === 'undefined' ? 'dark' : ((document.documentElement.dataset.theme as 'dark' | 'light') ?? 'dark'));
  const switchLang = (l: Lang) => {
    document.cookie = `gv_lang=${l}; path=/; max-age=31536000; samesite=lax`;
    window.location.reload();
  };
  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.cookie = `gv_theme=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.dataset.theme = next;
    setTheme(next);
  };
  const signOut = async () => {
    await fetch('/api/auth/session', { method: 'DELETE' });
    window.location.href = '/';
  };
  return (
    <div className="flex flex-col gap-3">
      <div>
        <label className="tiny mut" htmlFor="set-lang">{labels.language}</label>
        <select id="set-lang" className="input mt-1" value={lang} onChange={(e) => switchLang(e.target.value as Lang)}>
          <option value="en">English</option><option value="ar">العربية</option><option value="fr">Français</option>
        </select>
      </div>
      <button className="btn ghost small" type="button" onClick={toggleTheme}>{labels.theme}: {theme === 'dark' ? labels.dark : labels.light}</button>
      <button className="btn ghost small" type="button" onClick={signOut}>{labels.signOut}</button>
    </div>
  );
}
