import type { Metadata } from 'next';
import Link from 'next/link';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import OfflineRetry from '@/components/layout/OfflineRetry';

/* R118 — offline fallback. Precached by the service worker at install time and
   served whenever a navigation misses both the network and the page cache, so
   it must stay dependency-free (no DB, no external assets). */
export const metadata: Metadata = {
  title: 'Offline',
  robots: { index: false, follow: false }
};

export default async function OfflinePage() {
  const { lang } = await prefs();
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <p className="text-5xl font-extrabold" style={{ color: 'var(--violet)' }} aria-hidden>
        ⌁
      </p>
      <h1 className="mt-3 text-2xl font-bold">{t(lang, 'offline_title')}</h1>
      <p className="mt-3 text-sm opacity-80">{t(lang, 'offline_body')}</p>
      <div className="mt-6 flex flex-col items-center gap-2">
        <OfflineRetry label={t(lang, 'offline_retry')} />
        <Link className="btn ghost mt-2" href="/">
          {t(lang, 'back_home')}
        </Link>
      </div>
    </div>
  );
}
