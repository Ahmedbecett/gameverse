import type { Metadata } from 'next';
import { prefs } from '@/lib/prefs';
import { currentUser } from '@/lib/auth';
import { t } from '@/lib/i18n';
import { site } from '@/lib/seo';
import SupportForm from '@/components/support/SupportForm';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Help Center', description: 'FAQ, content reporting and direct contact with the GameVerse studio.', alternates: { canonical: '/support' } };

/* Mockup support screen: help-center cards + working contact form + real direct channels. */
export default async function SupportPage() {
  const { lang } = await prefs();
  const user = await currentUser();
  const cards = [
    { href: '#faq', title: t(lang, 'help_faq'), sub: t(lang, 'help_faq_sub'), icon: <path d="M9.2 9a3 3 0 1 1 4.3 2.7c-.9.5-1.5 1-1.5 2M12 17.5h.01M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z" /> },
    { href: '#report', title: t(lang, 'help_report'), sub: t(lang, 'help_report_sub'), icon: <path d="M12 3l9 16H3zM12 10v4M12 17h.01" /> },
    { href: '#contact', title: t(lang, 'help_contact'), sub: t(lang, 'help_contact_sub'), icon: <path d="M4 6h16v12H4zM4 7l8 6 8-6" /> }
  ];
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-extrabold">{t(lang, 'support_title')}</h1>
      <p className="mut mt-2">{t(lang, 'support_sub')}</p>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {cards.map((c) => (
          <a key={c.href} href={c.href} className="panel glow no-underline p-5" style={{ color: 'var(--text)' }}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="var(--electric)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{c.icon}</svg>
            <p className="mt-3 font-bold">{c.title}</p>
            <p className="mut tiny mt-1">{c.sub}</p>
          </a>
        ))}
      </div>

      <section id="faq" className="mt-10">
        <h2 className="text-lg font-bold">{t(lang, 'help_faq')}</h2>
        <div className="mt-3 flex flex-col gap-3">
          {([1, 2, 3, 4] as const).map((n) => (
            <details key={n} className="panel p-4">
              <summary className="cursor-pointer font-bold" style={{ fontSize: 14 }}>{t(lang, `faq${n}_q` as never)}</summary>
              <p className="mut tiny mt-2" style={{ lineHeight: 1.7 }}>{t(lang, `faq${n}_a` as never)}</p>
            </details>
          ))}
        </div>
      </section>

      <section id="report" className="mt-10">
        <h2 className="text-lg font-bold">{t(lang, 'help_report')}</h2>
        <p className="mut tiny mt-2">{t(lang, 'report_hint')}</p>
      </section>

      <section id="contact" className="mt-10">
        <h2 className="text-lg font-bold">{t(lang, 'help_contact')}</h2>
        <div className="mt-3">
          <SupportForm
            defaultEmail={user?.email}
            labels={{ name: t(lang, 'form_name'), email: t(lang, 'form_email'), message: t(lang, 'form_message'), send: t(lang, 'form_send'), ok: t(lang, 'form_ok'), err: t(lang, 'form_err') }}
          />
        </div>
        <div className="panel mt-4 flex flex-wrap items-center gap-4 p-4">
          <p className="font-bold" style={{ fontSize: 14 }}>{t(lang, 'contact_direct')}</p>
          <a className="navlink" href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>
          <a className="navlink" href={`https://wa.me/${site.contactWhatsapp}`} rel="noopener">WhatsApp {site.contactWhatsappDisplay}</a>
        </div>
      </section>
    </div>
  );
}
