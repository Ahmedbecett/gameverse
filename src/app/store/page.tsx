import type { Metadata } from 'next';
import GameCover from '@/components/games/GameCover';
import Link from 'next/link';
import { listPublishedProducts } from '@/lib/store';
import { prefs } from '@/lib/prefs';
import { t, type DictKey, type Lang } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import AddToCartButton from '@/components/store/AddToCartButton';
import CartBadgeLink from '@/components/store/CartBadgeLink';
import BuyButton from '@/components/store/BuyButton';
import { currentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Premium Store — GameVerse',
  description: 'Real digital goods with server-verified prices: games, DLC, season passes and bundles delivered to your library after confirmed payment.',
  alternates: { canonical: '/store' }
};

const KIND_KEY: Record<string, DictKey> = {
  game: 'kind_game',
  dlc: 'kind_dlc',
  bundle: 'kind_bundle',
  season_pass: 'kind_season_pass',
  cosmetic: 'kind_cosmetic'
};

function kindLabel(lang: Lang, kind: string): string {
  const k = KIND_KEY[kind];
  return k ? t(lang, k) : kind;
}

export default async function StorePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { lang } = await prefs();
  const user = await currentUser();
  const allProducts = await listPublishedProducts(lang);
  const selectedKind = sp.kind && KIND_KEY[sp.kind] ? sp.kind : '';
  const query = (sp.q ?? '').trim().toLowerCase();

  const products = allProducts.filter((p) => {
    if (selectedKind && p.kind !== selectedKind) return false;
    if (query) {
      const hay = `${p.title} ${p.description} ${p.localized?.title ?? ''} ${p.localized?.description ?? ''}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  const chipHref = (k?: string) => {
    const u = new URLSearchParams();
    if (k) u.set('kind', k);
    if (sp.q) u.set('q', sp.q);
    const qs = u.toString();
    return `/store${qs ? `?${qs}` : ''}`;
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'store_title') }]} />
          <h1 className="text-2xl font-extrabold">{t(lang, 'store_title')}</h1>
          <p className="mut mt-2 max-w-2xl">{t(lang, 'store_sub')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CartBadgeLink label={t(lang, 'cart_title')} />
          <Link href="/library" className="btn ghost small">{t(lang, 'nav_library')}</Link>
          <Link href="/membership" className="btn small">{t(lang, 'nav_membership')}</Link>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Link className={`chip ${!selectedKind ? 'active' : ''}`} href={chipHref()}>{t(lang, 'chip_all')}</Link>
          {(['bundle', 'season_pass', 'dlc', 'game', 'cosmetic'] as const).map((k) => (
            <Link key={k} className={`chip ${selectedKind === k ? 'active' : ''}`} href={chipHref(k)}>
              {kindLabel(lang, k)}
            </Link>
          ))}
        </div>
        <form role="search" action="/store" method="get" className="flex gap-2">
          {selectedKind ? <input type="hidden" name="kind" value={selectedKind} /> : null}
          <input
            className="input"
            style={{ width: 210 }}
            name="q"
            defaultValue={sp.q ?? ''}
            placeholder={t(lang, 'search_placeholder')}
            aria-label={t(lang, 'search_placeholder')}
          />
          <button className="btn ghost small" type="submit">{t(lang, 'search_title')}</button>
        </form>
      </div>

      {products.length === 0 ? (
        <p className="mut mt-6" data-testid="store-empty">{t(lang, 'empty_results')}</p>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" data-testid="store-grid">
          {products.map((p) => (
            <article key={p.id} className="panel card-game flex flex-col">
              <Link href={`/store/${p.slug}`} aria-label={p.localized?.title ?? p.title} className="relative block overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <GameCover
                  src={p.cover_image || '/covers/fallback.svg'}
                  alt={`${p.title} cover`}
                  width={640}
                  height={360}
                  loading="lazy"
                  style={{ width: '100%', height: 164, objectFit: 'cover', display: 'block' }}
                />
                <span className="badge" style={{ position: 'absolute', top: 10, insetInlineStart: 10, backdropFilter: 'blur(8px)', background: 'rgba(11,14,26,0.78)' }}>
                  {kindLabel(lang, p.kind)}
                </span>
                {p.discount_pct > 0 ? (
                  <span className="badge ok" style={{ position: 'absolute', top: 10, insetInlineEnd: 10 }}>
                    -{p.discount_pct}%
                  </span>
                ) : null}
              </Link>
              <div className="flex flex-1 flex-col gap-2 p-4">
                <h2 className="font-bold" style={{ fontSize: 16 }}>
                  <Link href={`/store/${p.slug}`} className="no-underline" style={{ color: 'var(--text)' }}>
                    {p.localized?.title ?? p.title}
                  </Link>
                </h2>
                <p className="mut" style={{ fontSize: 13 }}>{(p.localized?.description ?? p.description).slice(0, 130)}</p>
                {p.game_slug ? (
                  <div className="mt-1">
                    <Link href={`/games/${p.game_slug}`} className="navlink tiny" style={{ color: 'var(--electric)' }}>
                      🎮 {t(lang, 'game_details')} →
                    </Link>
                  </div>
                ) : null}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t pt-3" style={{ borderColor: 'var(--line)' }}>
                  <div>
                    <strong className="text-lg" data-testid="price">{formatMoney(p.price_cents, p.currency, lang)}</strong>
                    {p.compare_at_cents ? (
                      <span className="mut" style={{ textDecoration: 'line-through', fontSize: 12, marginInlineStart: 6 }}>
                        {formatMoney(p.compare_at_cents, p.currency, lang)}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <AddToCartButton productId={p.id} label={t(lang, 'add_to_cart')} />
                    <BuyButton
                      productId={p.id}
                      label={t(lang, 'buy_now')}
                      notConfigured={t(lang, 'payments_not_configured')}
                      signInHint={t(lang, 'sign_in_hint')}
                      signedIn={Boolean(user)}
                    />
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="panel mt-8 flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <strong className="block" style={{ fontSize: 15 }}>🔒 {t(lang, 'secure_checkout')}</strong>
          <p className="mut tiny mt-1">{t(lang, 'store_sub')}</p>
        </div>
        <Link href="/membership" className="btn ghost small">{t(lang, 'upgrade_membership')} →</Link>
      </div>
    </div>
  );
}
