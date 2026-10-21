import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import SignInButton from '@/components/auth/SignInButton';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Sign in', robots: { index: false, follow: false } };

export default async function LoginPage() {
  const user = await currentUser();
  if (user) redirect('/profile');
  const { lang } = await prefs();
  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="panel glow p-6">
        <h1 className="text-2xl font-extrabold">{t(lang, 'login_title')}</h1>
        <p className="mut tiny mt-2">{t(lang, 'login_sub')}</p>
        <div className="mt-5">
          <SignInButton label={t(lang, 'sign_in_google')} captchaLabel={t(lang, 'captcha_label')} />
        </div>
        <p className="mut tiny mt-4">{t(lang, 'login_note')}</p>
      </div>
    </div>
  );
}
