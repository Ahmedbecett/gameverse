import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import AuthPanel from '@/components/auth/AuthPanel';
import BrandLogo from '@/components/layout/BrandLogo';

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
          <BrandLogo size={36} />
          <div>
            <p className="font-extrabold" style={{ fontSize: 21, letterSpacing: '.04em', lineHeight: 1.15 }}>Game<span style={{ color: 'var(--brand)', marginInlineStart: 2 }}>Verse</span></p>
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
