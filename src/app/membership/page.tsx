import type { Metadata } from 'next';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { currentUser } from '@/lib/auth';
import { listPlans, membershipFor, DEFAULT_BENEFITS, activeSubscriptionFor } from '@/lib/membership';
import { formatMoney } from '@/lib/money';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import { SubscribeButton, CancelSubscriptionButton } from '@/components/membership/SubscribeButtons';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Membership — GameVerse', alternates: { canonical: '/membership' } };

const TIER_KEY = { free: 'tier_free', plus: 'tier_plus', pro: 'tier_pro' } as const;

export default async function MembershipPage() {
  const { lang } = await prefs();
  const plans = await listPlans();
  const user = await currentUser();
  const membership = user ? await membershipFor(user) : null;
  const sub = user ? await activeSubscriptionFor(user.id) : null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'membership_title') }]} />
      <h1 className="text-2xl font-extrabold">{t(lang, 'membership_title')}</h1>
      <p className="mut mt-2">{t(lang, 'membership_sub')}</p>
      {membership ? (
        <p className="mt-3 flex flex-wrap items-center gap-2">
          <span className="badge ok">{t(lang, 'current_plan')}: {t(lang, TIER_KEY[membership.tier])}</span>
          {sub?.status === 'active' || sub?.status === 'pending' ? (
            <CancelSubscriptionButton label={t(lang, 'cancel_subscription')} confirm={t(lang, 'cancel_confirm')} />
          ) : null}
        </p>
      ) : null}

      {plans.length === 0 ? (
        <p className="mut mt-6" data-testid="plans-empty">{t(lang, 'payments_not_configured')}</p>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-3" data-testid="plans-grid">
          {plans.map((p) => (
            <article key={p.id} className="panel p-5" data-testid={`plan-${p.tier}-${p.interval}`}>
              <h2 className="text-lg font-extrabold">{t(lang, TIER_KEY[p.tier])} <span className="mut" style={{ fontSize: 12 }}>({p.interval === 'month' ? t(lang, 'per_month') : t(lang, 'per_year')})</span></h2>
              <div className="mt-2 text-2xl font-extrabold">{p.price_cents === 0 ? t(lang, 'tier_free') : formatMoney(p.price_cents, p.currency, lang)}<span className="mut" style={{ fontSize: 13 }}>{p.price_cents === 0 ? '' : p.interval === 'month' ? t(lang, 'per_month') : t(lang, 'per_year')}</span></div>
              <ul className="mut mt-3 flex flex-col gap-1" style={{ fontSize: 13 }}>
                {(Array.isArray(p.benefits?.items) ? p.benefits.items : DEFAULT_BENEFITS[p.tier]).map((b: string) => <li key={b}>✓ {b.replace(/_/g, ' ')}</li>)}
              </ul>
              {membership?.tier === p.tier ? null : p.paypal_plan_id ? (
                <SubscribeButton planId={p.id} label={t(lang, 'subscribe')} notConfigured={t(lang, 'payments_not_configured')} />
              ) : (
                <p className="mut mt-4" style={{ fontSize: 12 }} data-testid="plan-pending-note">{t(lang, 'payments_not_configured')}</p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
