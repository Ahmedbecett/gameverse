import type { Metadata } from 'next';
import GameCover from '@/components/games/GameCover';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProductBySlug, libraryFor } from '@/lib/store';
import { prefs } from '@/lib/prefs';
import { t, type DictKey } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import { currentUser } from '@/lib/auth';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import BuyButton from '@/components/store/BuyButton';
import AddToCartButton from '@/components/store/AddToCartButton';
import CartBadgeLink from '@/components/store/CartBadgeLink';

export const dynamic = 'force-dynamic';

const KIND_KEY: Record<string, DictKey> = {
  game: 'kind_game',
  dlc: 'kind_dlc',
  bundle: 'kind_bundle',
  season_pass: 'kind_season_pass',
  cosmetic: 'kind_cosmetic'
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) return { title: 'Not found — GameVerse' };
  return { title: `${p.localized?.title ?? p.title} — GameVerse Store`, description: (p.localized?.description ?? p.description).slice(0, 155), alternates: { canonical: `/store/${p.slug}` } };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { lang } = await prefs();
  const p = await getProductBySlug(slug, lang);
  if (!p) notFound();
  const user = await currentUser();
  const owned = user ? (await libraryFor(user)).some((i) => i.product.id === p.id) : false;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { href: '/store', label: t(lang, 'store_title') }, { label: p.localized?.title ?? p.title }]} />
        <CartBadgeLink label={t(lang, 'cart_title')} />
      </div>
      <div className="panel mt-4 grid gap-6 p-6 md:grid-cols-2" data-testid="product-detail">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <GameCover src={p.cover_image || '/covers/fallback.svg'} alt={`${p.title} cover`} width={640} height={360}
          style={{ width: '100%', height: 'auto', borderRadius: 12, objectFit: 'cover' }} />
        <div className="flex flex-col gap-3">
          <h1 className="text-2xl font-extrabold">{p.localized?.title ?? p.title}</h1>
          <div className="flex flex-wrap gap-1.5">
            <span className="badge">{KIND_KEY[p.kind] ? t(lang, KIND_KEY[p.kind]) : p.kind}</span>
            {p.discount_pct > 0 ? <span className="badge ok">-{p.discount_pct}%</span> : null}
          </div>
          <p className="mut">{p.localized?.description ?? p.description}</p>
          {p.game_slug ? (
            <div>
              <Link href={`/games/${p.game_slug}`} className="navlink tiny" style={{ color: 'var(--electric)' }}>
                🎮 {t(lang, 'game_details')} →
              </Link>
            </div>
          ) : null}
          <div className="text-3xl font-extrabold" data-testid="price">
            {formatMoney(p.price_cents, p.currency, lang)}
            {p.compare_at_cents ? <span className="mut" style={{ textDecoration: 'line-through', fontSize: 16, marginInlineStart: 10 }}>{formatMoney(p.compare_at_cents, p.currency, lang)}</span> : null}
          </div>
          {owned ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge ok">{t(lang, 'in_library')}</span>
              <Link className="btn ghost small" href="/library">{t(lang, 'view_library')}</Link>
              {p.game_slug ? <Link className="btn small" href={`/play/${p.game_slug}`}>{t(lang, 'play_now')}</Link> : null}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <BuyButton productId={p.id} label={t(lang, 'buy_now')} notConfigured={t(lang, 'payments_not_configured')}
                signInHint={t(lang, 'sign_in_hint')} signedIn={Boolean(user)} />
              <AddToCartButton productId={p.id} label={t(lang, 'add_to_cart')} />
            </div>
          )}
          <p className="mut" style={{ fontSize: 12 }}>🔒 {t(lang, 'secure_checkout')}</p>
        </div>
      </div>
    </div>
  );
}
