import type { Metadata } from 'next';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import CartView from '@/components/store/CartView';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Cart — GameVerse', alternates: { canonical: '/cart' }, robots: { index: false, follow: true } };

export default async function CartPage() {
  const { lang } = await prefs();
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'cart_title') }]} />
      <h1 className="text-2xl font-extrabold">{t(lang, 'cart_title')}</h1>
      <CartView labels={{
        title: t(lang, 'store_title'), empty: t(lang, 'cart_empty'), checkout: t(lang, 'checkout_continue'),
        notConfigured: t(lang, 'payments_not_configured'), total: t(lang, 'total'), remove: t(lang, 'remove_line'), clear: t(lang, 'clear_cart')
      }} />
    </div>
  );
}
