import type { Metadata } from 'next';
import GameCover from '@/components/games/GameCover';
import Link from 'next/link';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { currentUser } from '@/lib/auth';
import { libraryFor, ordersFor } from '@/lib/store';
import { membershipFor } from '@/lib/membership';
import { formatMoney } from '@/lib/money';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import MemberBadge from '@/components/membership/MemberBadge';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'My Library — GameVerse', robots: { index: false, follow: false } };

export default async function LibraryPage() {
  const { lang } = await prefs();
  const user = await currentUser();
  if (!user) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <h1 className="text-2xl font-extrabold">{t(lang, 'library_title_my')}</h1>
        <p className="mut mt-3">{t(lang, 'sign_in_hint')} <Link className="btn small" href="/login?next=/library">{t(lang, 'sign_in')}</Link></p>
      </div>
    );
  }
  const [items, orders, membership] = await Promise.all([libraryFor(user, lang), ordersFor(user), membershipFor(user)]);
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'library_title_my') }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-extrabold">{t(lang, 'library_title_my')}</h1>
          <MemberBadge tier={membership.tier} />
        </div>
        <div className="flex items-center gap-2">
          <span className="badge ok">{t(lang, membership.tier === 'plus' ? 'tier_plus' : membership.tier === 'pro' ? 'tier_pro' : 'tier_free')}</span>
          <Link href="/store" className="btn ghost small">{t(lang, 'nav_store')}</Link>
        </div>
      </div>

      <h2 className="mt-6 font-bold">{t(lang, 'store_title')}</h2>
      {items.length === 0 ? (
        <p className="mut mt-2" data-testid="library-empty">{t(lang, 'library_empty')} <Link href="/store" className="navlink" style={{ color: 'var(--electric)' }}>{t(lang, 'nav_store')}</Link></p>
      ) : (
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="library-grid">
          {items.map((it) => (
            <article key={it.id} className="panel card-game">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <GameCover src={it.product.cover_image || '/covers/fallback.svg'} alt="" width={640} height={360} loading="lazy"
                style={{ width: '100%', height: 130, objectFit: 'cover', display: 'block' }} />
              <div className="flex flex-1 flex-col gap-2 p-4">
                <h3 className="font-bold" style={{ fontSize: 15 }}>{it.product.localized?.title ?? it.product.title}</h3>
                <div className="flex gap-1"><span className="badge ok">{it.kind}</span></div>
                <div className="mt-auto flex flex-wrap gap-2 pt-2">
                  <Link className="btn small" href={it.product.game_slug ? `/play/${it.product.game_slug}` : `/store/${it.product.slug}`}>
                    {it.product.game_slug ? t(lang, 'play_now') : t(lang, 'game_details')}
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <h2 className="mt-8 font-bold">{t(lang, 'orders_title')}</h2>
      {orders.length === 0 ? <p className="mut mt-2">—</p> : (
        <div className="panel mt-3 overflow-x-auto">
          <table className="w-full" style={{ fontSize: 13 }}>
            <thead><tr className="mut"><th className="p-2 text-start">ID</th><th className="p-2 text-start">{t(lang, 'order_status')}</th><th className="p-2 text-start">{t(lang, 'total')}</th><th className="p-2 text-start">Date</th></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-t" style={{ borderColor: 'var(--line)' }}>
                  <td className="p-2 mut">{o.id.slice(0, 8)}</td>
                  <td className="p-2"><span className={`badge ${o.status === 'fulfilled' ? 'ok' : o.status === 'failed' || o.status === 'refunded' ? 'bad' : ''}`}>{o.status}</span></td>
                  <td className="p-2">{formatMoney(o.total_cents, o.currency, lang)}</td>
                  <td className="p-2 mut">{new Date(o.created_at).toLocaleDateString(lang === 'ar' ? 'ar-EG' : lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
