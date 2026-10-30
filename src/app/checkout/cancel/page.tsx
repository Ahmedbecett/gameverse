import type { Metadata } from 'next';
import Link from 'next/link';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import Breadcrumbs from '@/components/seo/Breadcrumbs';

export const metadata: Metadata = { title: 'Checkout cancelled — GameVerse', robots: { index: false, follow: false } };

export default async function CheckoutCancelPage() {
  const { lang } = await prefs();
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'cart_title') }]} />
      <h1 className="text-2xl font-extrabold">{t(lang, 'cart_title')}</h1>
      <p className="mut mt-3" data-testid="checkout-cancelled">{t(lang, 'checkout_cancelled')}</p>
      <div className="mt-4 flex gap-2">
        <Link className="btn" href="/cart">{t(lang, 'cart_title')}</Link>
        <Link className="btn ghost" href="/store">{t(lang, 'store_title')}</Link>
      </div>
    </div>
  );
}
