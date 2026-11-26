import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import AuthPanel from '@/components/auth/AuthPanel';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Sign in — GameVerse', robots: { index: false, follow: false } };

/* Entry gate: the whole library opens only after a Gmail code sent over Brevo.
   No phone channel, no Google OAuth — owner directive. */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = (await searchParams).next;
  // Only local absolute paths are allowed; reject protocol-relative URLs and backslashes.
  const returnTo = next && next.startsWith('/') && !next.startsWith('//') && !/[\\\x00-\x1f\x7f]/.test(next) ? next : '/';
  const user = await currentUser();
  if (user) redirect(returnTo);
  const { lang } = await prefs();
  return (
    <div className="hero-bg" style={{ minHeight: '70vh', display: 'grid', placeItems: 'center', padding: '48px 16px' }}>
      <div className="panel glow w-full p-8" style={{ maxWidth: 460 }} data-testid="login-gate">
        <div className="flex items-center gap-3">
          <svg width="34" height="34" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <rect x="2" y="8" width="28" height="17" rx="8" fill="url(#gvl2)" />
            <circle cx="11" cy="16.5" r="2.2" fill="#0b1122" /><circle cx="21.5" cy="14" r="1.7" fill="#0b1122" /><circle cx="24.5" cy="18.5" r="1.7" fill="#0b1122" />
            <defs><linearGradient id="gvl2" x1="0" y1="0" x2="32" y2="32"><stop stopColor="#38bdf8" /><stop offset="1" stopColor="#a855f7" /></linearGradient></defs>
          </svg>
          <div>
            <p className="font-extrabold" style={{ fontSize: 21, letterSpacing: '.045em', lineHeight: 1.15 }}>Game<span style={{ color: 'var(--violet)', marginInlineStart: 2 }}>Verse</span></p>
            <p className="mut tiny">{t(lang, 'tagline')}</p>
          </div>
        </div>
        <h1 className="mt-6 text-2xl font-extrabold">{t(lang, 'login_gate_title')}</h1>
        <p className="mut tiny mt-2" style={{ lineHeight: 1.7 }}>{t(lang, 'login_gate_sub')}</p>
        <div className="mt-5">
          <AuthPanel returnTo={returnTo} labels={{ captcha: t(lang, 'captcha_label'), mail: t(lang, 'email_label'), mailSend: t(lang, 'email_send'), verify: t(lang, 'phone_verify'), hint: t(lang, 'captcha_hint'), back: t(lang, 'edit_code') }} />
        </div>
        <p className="mut tiny mt-5" style={{ lineHeight: 1.7 }}>{t(lang, 'login_gate_note')}</p>
      </div>
    </div>
  );
}
