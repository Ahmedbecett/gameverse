import Link from 'next/link';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';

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
