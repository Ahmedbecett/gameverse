import type { Metadata } from 'next';
import Link from 'next/link';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';

/* 404s must never be crawlable: a soft 404 on a filtered URL was reported in
   Search Console on 2026-11-17 — those URLs now return a real 404 + noindex. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function NotFound() {
  const { lang } = await prefs();
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <p className="text-5xl font-extrabold" style={{ color: 'var(--violet)' }}>404</p>
      <p className="mt-3">{t(lang, 'not_found')}</p>
      <Link className="btn mt-6" href="/">{t(lang, 'back_home')}</Link>
    </div>
  );
}
