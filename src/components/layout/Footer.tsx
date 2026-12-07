import Link from 'next/link';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { site } from '@/lib/seo';
import BrandLogo from './BrandLogo';

export const dynamic = 'force-dynamic';

/* Mockup footer: brand + tagline, quick links, support, legal columns, real contact channels. */
export default async function Footer() {
  const { lang } = await prefs();
  return (
    <footer className="mt-16 border-t" style={{ borderColor: 'var(--line)', background: 'var(--panel)' }}>
      {/* Blueprint deck (slide 13) — join CTA band */}
      <div className="border-b" style={{ borderColor: 'var(--line)' }}>
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-5 px-4 py-8 text-center md:flex-row md:justify-between md:text-start">
          <div className="flex items-center gap-3">
            <BrandLogo size={44} />
            <div>
              <p className="font-extrabold" style={{ fontSize: 21, letterSpacing: '.045em', lineHeight: 1.15 }}>
                Game<span style={{ color: 'var(--brand)', marginInlineStart: 2 }}>Verse</span>
              </p>
              <p className="mut tiny mt-1">{t(lang, 'cta_thanks')}</p>
            </div>
          </div>
          <div className="flex flex-col items-center gap-2 md:items-end">
            <p className="font-bold">{t(lang, 'cta_join')}</p>
            <a className="btn btn-brand no-underline" href={site.url} rel="noopener">
              {site.url.replace(/^https?:\/\//, '')}
            </a>
          </div>
        </div>
      </div>
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="flex items-center font-extrabold" style={{ gap: 10, fontSize: 19, letterSpacing: '.045em', lineHeight: 1.15 }}>
            <BrandLogo size={26} />
            Game<span style={{ color: 'var(--brand)', marginInlineStart: 2 }}>Verse</span>
          </p>
          <p className="mut tiny mt-2">{t(lang, 'tagline')}</p>
          <div className="mt-4 flex gap-2">
            <a className="panel flex items-center justify-center no-underline" href={`https://wa.me/${site.contactWhatsapp}`} rel="noopener" aria-label="WhatsApp"
              style={{ width: 40, height: 40, borderRadius: 12 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 1-13.4 7.8L3 21l1.3-4.4A9 9 0 1 1 21 12z" /><path d="M9 9.5c.4 2.6 2.9 5 5.5 5.4l1-1.4 2 .9-.4 1.6c-3.6.6-8.6-4.3-8-8l1.6-.4.9 2z" /></svg>
            </a>
            <a className="panel flex items-center justify-center no-underline" href={`mailto:${site.contactEmail}`} aria-label="Email"
              style={{ width: 40, height: 40, borderRadius: 12 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--electric)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 6h16v12H4zM4 7l8 6 8-6" /></svg>
            </a>
            <a className="panel flex items-center justify-center no-underline" href={site.telegramUrl} rel="noopener" aria-label="Telegram — GameVerse | Play More"
              style={{ width: 40, height: 40, borderRadius: 12 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="10" fill="#229ED9" />
                <path d="M17.3 7.3 15.9 15c-.1.6-.5.8-1 .5l-2.9-2.1-1.4 1.4c-.2.2-.3.3-.6.3l.2-3 5.5-5c.2-.2 0-.3-.3-.1l-6.8 4.3-2.9-.9c-.6-.2-.6-.6.1-.9l11.4-4.4c.5-.2 1 .1.8 1.2z" fill="#fff" />
              </svg>
            </a>
          </div>
        </div>
        <nav className="foot-col" aria-label={t(lang, 'quick_links')}>
          <p className="foot-head">{t(lang, 'quick_links')}</p>
          <Link className="navlink" href="/">{t(lang, 'nav_home')}</Link>
          <Link className="navlink" href="/games?type=play">{t(lang, 'live_panel')}</Link>
          <Link className="navlink" href="/downloads">{t(lang, 'dl_panel')}</Link>
          <Link className="navlink" href="/store">{t(lang, 'nav_store')}</Link>
          <Link className="navlink" href="/membership">{t(lang, 'nav_membership')}</Link>
          <Link className="navlink" href="/original-games">{t(lang, 'originals_title')}</Link>
          <Link className="navlink" href="/leaderboards">{t(lang, 'nav_lead')}</Link>
          <Link className="navlink" href="/challenges">{t(lang, 'nav_challenges')}</Link>
          <Link className="navlink" href="/categories">{t(lang, 'categories')}</Link>
          <Link className="navlink" href="/news">{t(lang, 'nav_news')}</Link>
          <Link className="navlink" href="/community">{t(lang, 'nav_community')}</Link>
          <Link className="navlink" href="/developers">{t(lang, 'nav_dev')}</Link>
          <a className="navlink" href="/dl/gameverse-2.7.0.apk" download="gameverse-2.7.0.apk">📱 {t(lang, 'android_app_btn')}</a>
          <Link className="navlink" href="/about">{t(lang, 'nav_about')}</Link>
        </nav>
        <nav className="foot-col" aria-label={t(lang, 'support_col')}>
          <p className="foot-head">{t(lang, 'support_col')}</p>
          <Link className="navlink" href="/support">{t(lang, 'support_title')}</Link>
          <Link className="navlink" href="/support#faq">{t(lang, 'help_faq')}</Link>
          <Link className="navlink" href="/support#report">{t(lang, 'help_report')}</Link>
          <Link className="navlink" href="/status">{t(lang, 'status_page')}</Link>
          <a className="navlink" href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>
          <a className="navlink" href={`https://wa.me/${site.contactWhatsapp}`} rel="noopener">WhatsApp {site.contactWhatsappDisplay}</a>
          <a className="navlink" href={site.telegramUrl} rel="noopener">Telegram — GameVerse | Play More</a>
        </nav>
        <nav className="foot-col" aria-label={t(lang, 'legal_col')}>
          <p className="foot-head">{t(lang, 'legal_col')}</p>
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
