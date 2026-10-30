import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { currentUser } from '@/lib/auth';
import { syncSubscriptionFromPaypal } from '@/lib/membership';
import Breadcrumbs from '@/components/seo/Breadcrumbs';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Membership — GameVerse', robots: { index: false, follow: false } };

/* PayPal redirects here with ?subscription_id=… — the server re-verifies the
   subscription state against the PayPal API before granting anything. */
export default async function MembershipReturnPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await currentUser();
  if (!user) redirect('/login?next=/membership');
  const { lang } = await prefs();
  const subId = String(sp.subscription_id ?? '');
  let state = 'fail';
  if (subId) {
    try {
      const s = await syncSubscriptionFromPaypal(subId);
      state = s === 'active' ? 'ok' : s === 'pending' ? 'pending' : 'fail';
    } catch (e) { console.error('membership return sync', e); }
  }
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { href: '/membership', label: t(lang, 'membership_title') }]} />
      <h1 className="text-2xl font-extrabold">{t(lang, 'membership_title')}</h1>
      <div className="panel mt-4 p-6 text-center" data-testid={`membership-return-${state}`}>
        {state === 'ok' ? <p className="font-bold" style={{ color: 'var(--green)' }}>✓ {t(lang, 'membership_active')}</p> : null}
        {state === 'pending' ? <p className="mut">{t(lang, 'membership_pending')}</p> : null}
        {state === 'fail' ? <p className="font-bold" style={{ color: '#ef4444' }}>✕ {t(lang, 'membership_fail')}</p> : null}
        <div className="mt-4 flex justify-center gap-2">
          <Link className="btn" href="/membership">{t(lang, 'membership_title')}</Link>
          <Link className="btn ghost" href="/">{t(lang, 'nav_home')}</Link>
        </div>
      </div>
    </div>
  );
}
