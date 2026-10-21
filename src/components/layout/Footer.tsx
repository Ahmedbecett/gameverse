import Link from 'next/link';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function Footer() {
  const { lang } = await prefs();
  return (
    <footer className="mt-16 border-t" style={{ borderColor: 'var(--line)' }}>
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-10 md:grid-cols-3">
        <div>
          <p className="font-extrabold text-lg">Game<span style={{ color: 'var(--violet)' }}>Verse</span></p>
          <p className="mut tiny mt-2">{t(lang, 'tagline')}</p>
        </div>
        <nav className="flex flex-col gap-2">
          <Link className="navlink" href="/privacy">{t(lang, 'footer_privacy')}</Link>
          <Link className="navlink" href="/terms">{t(lang, 'footer_terms')}</Link>
          <Link className="navlink" href="/partners">Partners & Sources</Link>
          <a className="navlink" href="mailto:ahmedbecetti41@gmail.com">{t(lang, 'footer_support')}</a>
          <a className="navlink" href="https://wa.me/213784302071" rel="noopener">WhatsApp +213 784 302 071</a>
        </nav>
        <p className="mut tiny">{t(lang, 'footer_rights')}</p>
      </div>
    </footer>
  );
}
