import type { Metadata } from 'next';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { currentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import SettleClient from '@/components/store/SettleClient';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Checkout — GameVerse', robots: { index: false, follow: false } };

export default async function CheckoutReturnPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await currentUser();
  if (!user) redirect('/login?next=/checkout/return');
  const orderId = String(sp.order ?? '');
  const { lang } = await prefs();
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'checkout_continue') }]} />
      <h1 className="text-2xl font-extrabold">{t(lang, 'checkout_continue')}</h1>
      {orderId ? (
        <SettleClient orderId={orderId} labels={{
          processing: t(lang, 'processing_payment'), ok: t(lang, 'checkout_return_ok'),
          fail: t(lang, 'checkout_return_fail'), library: t(lang, 'view_library'), home: t(lang, 'nav_home')
        }} />
      ) : (
        <p className="mut mt-4" data-testid="settle-fail">{t(lang, 'checkout_return_fail')}</p>
      )}
    </div>
  );
}
