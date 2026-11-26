import type { Metadata } from 'next';
import GameCover from '@/components/games/GameCover';
import Link from 'next/link';
import { listPublishedProducts } from '@/lib/store';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import AddToCartButton from '@/components/store/AddToCartButton';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Premium Store — GameVerse',
  description: 'Real digital goods with server-verified prices: games, DLC and bundles delivered to your library after confirmed payment.',
  alternates: { canonical: '/store' }
};

export default async function StorePage() {
  const { lang } = await prefs();
  const products = await listPublishedProducts(lang);
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'store_title') }]} />
      <h1 className="text-2xl font-extrabold">{t(lang, 'store_title')}</h1>
      <p className="mut mt-2">{t(lang, 'store_sub')}</p>

      {products.length === 0 ? (
        <p className="mut mt-6" data-testid="store-empty">{t(lang, 'cart_empty')}</p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="store-grid">
          {products.map((p) => (
            <article key={p.id} className="panel card-game">
              <Link href={`/store/${p.slug}`} aria-label={p.localized?.title ?? p.title}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <GameCover src={p.cover_image || '/covers/fallback.svg'} alt={`${p.title} cover`} width={640} height={360} loading="lazy"
                  style={{ width: '100%', height: 140, objectFit: 'cover', display: 'block' }} />
              </Link>
              <div className="flex flex-1 flex-col gap-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-bold" style={{ fontSize: 15 }}>
                    <Link href={`/store/${p.slug}`} className="no-underline" style={{ color: 'var(--text)' }}>{p.localized?.title ?? p.title}</Link>
                  </h2>
                  {p.discount_pct > 0 ? <span className="badge ok">-{p.discount_pct}%</span> : null}
                </div>
                <p className="mut" style={{ fontSize: 13 }}>{(p.localized?.description ?? p.description).slice(0, 110)}</p>
                <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                  <div>
                    <strong data-testid="price">{formatMoney(p.price_cents, p.currency, lang)}</strong>
                    {p.compare_at_cents ? <span className="mut" style={{ textDecoration: 'line-through', fontSize: 12, marginInlineStart: 6 }}>{formatMoney(p.compare_at_cents, p.currency, lang)}</span> : null}
                  </div>
                  <AddToCartButton productId={p.id} label={t(lang, 'add_to_cart')} />
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
