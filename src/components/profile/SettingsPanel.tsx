'use client';
import { useState } from 'react';
import type { Lang } from '@/lib/i18n';

type Labels = { language: string; theme: string; dark: string; light: string; signOut: string; profilePublic: string; deleteAccount: string; deleteConfirm: string; digestOptIn: string; digestHint: string; digestPreview: string };

/* Account settings widget: language + theme (cookie prefs), public-profile switch
   (real DB column) and session sign-out. */
export default function SettingsPanel({ lang, labels, profilePublic, digestOptIn }: { lang: Lang; labels: Labels; profilePublic?: boolean; digestOptIn?: boolean }) {
  const [theme, setTheme] = useState<'dark' | 'light'>(typeof document === 'undefined' ? 'dark' : ((document.documentElement.dataset.theme as 'dark' | 'light') ?? 'dark'));
  const [pub, setPub] = useState<boolean>(profilePublic ?? true);
  const [dig, setDig] = useState<boolean>(digestOptIn ?? false);
  const [saving, setSaving] = useState(false);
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
  const togglePublic = async () => {
    setSaving(true);
    const next = !pub;
    const r = await fetch('/api/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profilePublic: next }) });
    setSaving(false);
    if (r.status === 200) setPub(next);
  };
  const delAccount = async () => {
    if (!window.confirm(labels.deleteConfirm)) return;
    const r = await fetch('/api/profile', { method: 'DELETE' });
    if (r.status === 200) window.location.href = '/';
    else { const j = await r.json().catch(() => ({})); window.alert(j.error || 'Delete failed.'); }
  };
  const toggleDigest = async () => {
    const next = !dig;
    const r = await fetch('/api/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ digestOptIn: next }) });
    if (r.status === 200) setDig(next);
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
          <option value="es">Español</option><option value="pt-BR">Português (BR)</option><option value="tr">Türkçe</option><option value="id">Bahasa Indonesia</option>
        </select>
      </div>
      {profilePublic !== undefined ? (
        <label className="flex items-center gap-2 tiny" data-testid="profile-public-toggle">
          <input type="checkbox" checked={pub} disabled={saving} onChange={togglePublic} />
          {labels.profilePublic}
        </label>
      ) : null}
      {digestOptIn !== undefined ? (
        <div className="flex flex-col gap-2">
          <label className="flex items-start gap-2 tiny" data-testid="digest-toggle">
            <input type="checkbox" checked={dig} onChange={toggleDigest} style={{ marginTop: 3 }} />
            <span>{labels.digestOptIn}<span className="mut" style={{ display: 'block' }}>{labels.digestHint}</span></span>
          </label>
          <button className="btn ghost small" type="button" data-testid="digest-preview-btn" onClick={async () => { const r = await fetch('/api/digest/preview', { method: 'POST' }); const j = await r.json().catch(() => ({})); window.alert(r.status === 200 ? (j.delivered ? 'OK' : 'QUEUED-FAIL') : (j.error || String(r.status))); }}>{labels.digestPreview}</button>
        </div>
      ) : null}
      <button className="btn ghost small" type="button" onClick={toggleTheme}>{labels.theme}: {theme === 'dark' ? labels.dark : labels.light}</button>
      <button className="btn ghost small" type="button" onClick={signOut}>{labels.signOut}</button>
      <button className="btn ghost small" type="button" data-testid="delete-account" onClick={delAccount} style={{ color: '#f87171', borderColor: '#7f1d1d' }}>{labels.deleteAccount}</button>
    </div>
  );
}
