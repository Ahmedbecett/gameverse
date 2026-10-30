import Link from 'next/link';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

/* Mockup footer: brand + tagline, quick links, support, legal columns, real contact channels. */
export default async function Footer() {
  const { lang } = await prefs();
  return (
    <footer className="mt-16 border-t" style={{ borderColor: 'var(--line)', background: 'var(--panel)' }}>
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="flex items-center gap-2 text-lg font-extrabold">
            <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <rect x="2" y="8" width="28" height="17" rx="8" fill="url(#gvf)" />
              <circle cx="11" cy="16.5" r="2.2" fill="#0b1122" /><circle cx="21.5" cy="14" r="1.7" fill="#0b1122" /><circle cx="24.5" cy="18.5" r="1.7" fill="#0b1122" />
              <defs><linearGradient id="gvf" x1="0" y1="0" x2="32" y2="32"><stop stopColor="#38bdf8" /><stop offset="1" stopColor="#a855f7" /></linearGradient></defs>
            </svg>
            Game<span style={{ color: 'var(--violet)' }}>Verse</span>
          </p>
          <p className="mut tiny mt-2">{t(lang, 'tagline')}</p>
          <div className="mt-4 flex gap-2">
            <a className="panel flex items-center justify-center no-underline" href="https://wa.me/213784302071" rel="noopener" aria-label="WhatsApp"
              style={{ width: 36, height: 36, borderRadius: 10 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 1-13.4 7.8L3 21l1.3-4.4A9 9 0 1 1 21 12z" /><path d="M9 9.5c.4 2.6 2.9 5 5.5 5.4l1-1.4 2 .9-.4 1.6c-3.6.6-8.6-4.3-8-8l1.6-.4.9 2z" /></svg>
            </a>
            <a className="panel flex items-center justify-center no-underline" href="mailto:ahmedbecetti41@gmail.com" aria-label="Email"
              style={{ width: 36, height: 36, borderRadius: 10 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--electric)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 6h16v12H4zM4 7l8 6 8-6" /></svg>
            </a>
            <a className="panel flex items-center justify-center no-underline" href="https://t.me/GameVerseGames" rel="noopener" aria-label="Telegram — GameVerse | Play More"
              style={{ width: 36, height: 36, borderRadius: 10 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="10" fill="#229ED9" />
                <path d="M17.3 7.3 15.9 15c-.1.6-.5.8-1 .5l-2.9-2.1-1.4 1.4c-.2.2-.3.3-.6.3l.2-3 5.5-5c.2-.2 0-.3-.3-.1l-6.8 4.3-2.9-.9c-.6-.2-.6-.6.1-.9l11.4-4.4c.5-.2 1 .1.8 1.2z" fill="#fff" />
              </svg>
            </a>
          </div>
        </div>
        <nav className="flex flex-col gap-2" aria-label={t(lang, 'quick_links')}>
          <p className="font-bold" style={{ fontSize: 13 }}>{t(lang, 'quick_links')}</p>
          <Link className="navlink" href="/">{t(lang, 'nav_home')}</Link>
          <Link className="navlink" href="/games?type=play">{t(lang, 'live_panel')}</Link>
          <Link className="navlink" href="/downloads">{t(lang, 'dl_panel')}</Link>
          <Link className="navlink" href="/original-games">{t(lang, 'originals_title')}</Link>
          <Link className="navlink" href="/leaderboards">{t(lang, 'nav_lead')}</Link>
          <Link className="navlink" href="/challenges">{t(lang, 'nav_challenges')}</Link>
          <Link className="navlink" href="/categories">{t(lang, 'categories')}</Link>
          <Link className="navlink" href="/news">{t(lang, 'nav_news')}</Link>
          <Link className="navlink" href="/community">{t(lang, 'nav_community')}</Link>
          <Link className="navlink" href="/developers">{t(lang, 'nav_dev')}</Link>
          <Link className="navlink" href="/about">{t(lang, 'nav_about')}</Link>
        </nav>
        <nav className="flex flex-col gap-2" aria-label={t(lang, 'support_col')}>
          <p className="font-bold" style={{ fontSize: 13 }}>{t(lang, 'support_col')}</p>
          <Link className="navlink" href="/support">{t(lang, 'support_title')}</Link>
          <Link className="navlink" href="/support#faq">{t(lang, 'help_faq')}</Link>
          <Link className="navlink" href="/support#report">{t(lang, 'help_report')}</Link>
          <Link className="navlink" href="/status">{t(lang, 'status_page')}</Link>
          <a className="navlink" href="mailto:ahmedbecetti41@gmail.com">ahmedbecetti41@gmail.com</a>
          <a className="navlink" href="https://wa.me/213784302071" rel="noopener">WhatsApp +213 784 302 071</a>
          <a className="navlink" href="https://t.me/GameVerseGames" rel="noopener">Telegram — GameVerse | Play More</a>
        </nav>
        <nav className="flex flex-col gap-2" aria-label={t(lang, 'legal_col')}>
          <p className="font-bold" style={{ fontSize: 13 }}>{t(lang, 'legal_col')}</p>
          <Link className="navlink" href="/privacy">{t(lang, 'footer_privacy')}</Link>
          <Link className="navlink" href="/terms">{t(lang, 'footer_terms')}</Link>
          <Link className="navlink" href="/copyright">{t(lang, 'copyright_title')}</Link>
          <Link className="navlink" href="/partners">Partners & Sources</Link>
          <Link className="navlink" href="/press">{t(lang, 'press_kit')}</Link>
        </nav>
      </div>
      <div className="border-t" style={{ borderColor: 'var(--line)' }}>
        <p className="mut tiny mx-auto max-w-7xl px-4 py-4">{t(lang, 'footer_rights')}</p>
      </div>
    </footer>
  );
}
