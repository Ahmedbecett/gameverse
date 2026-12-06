import type { Metadata } from 'next';
import Link from 'next/link';
import { prefs } from '@/lib/prefs';
import { t, type DictKey, type Lang } from '@/lib/i18n';
import { currentUser } from '@/lib/auth';
import { listPlans, membershipFor, DEFAULT_BENEFITS, activeSubscriptionFor } from '@/lib/membership';
import { paypalConfigured } from '@/lib/paypal';
import { formatMoney } from '@/lib/money';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import { SubscribeButton, CancelSubscriptionButton } from '@/components/membership/SubscribeButtons';
import MemberBadge from '@/components/membership/MemberBadge';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Membership — GameVerse', alternates: { canonical: '/membership' } };

const TIER_KEY = { free: 'tier_free', plus: 'tier_plus', pro: 'tier_pro' } as const;

const BENEFIT_KEY: Record<string, DictKey> = {
  play_online: 'benefit_play_online',
  community_read: 'benefit_community_read',
  community_post: 'benefit_community_post',
  no_ads: 'benefit_no_ads',
  library_cloud: 'benefit_library_cloud',
  support_priority: 'benefit_support_priority',
  pro_badge: 'benefit_pro_badge',
  early_access: 'benefit_early_access'
};

function benefitLabel(lang: Lang, code: string): string {
  const k = BENEFIT_KEY[code];
  return k ? t(lang, k) : code.replace(/_/g, ' ');
}

export default async function MembershipPage() {
  const { lang } = await prefs();
  const plans = await listPlans();
  const user = await currentUser();
  const membership = user ? await membershipFor(user) : null;
  const sub = user ? await activeSubscriptionFor(user.id) : null;
  const paymentsReady = paypalConfigured();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'membership_title') }]} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">{t(lang, 'membership_title')}</h1>
          <p className="mut mt-2 max-w-2xl">{t(lang, 'membership_sub')}</p>
        </div>
        {membership ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge ok">{t(lang, 'current_plan')}: {t(lang, TIER_KEY[membership.tier])}</span>
            <MemberBadge tier={membership.tier} />
            {sub?.status === 'active' || sub?.status === 'pending' ? (
              <CancelSubscriptionButton label={t(lang, 'cancel_subscription')} confirm={t(lang, 'cancel_confirm')} />
            ) : null}
          </div>
        ) : (
          <Link href="/login?next=/membership" className="btn ghost small">{t(lang, 'sign_in')}</Link>
        )}
      </div>

      {plans.length === 0 ? (
        <p className="mut mt-6" data-testid="plans-empty">{t(lang, 'payments_not_configured')}</p>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3" data-testid="plans-grid">
          {/* Free Tier Overview Card */}
          <article className="panel flex flex-col p-5" data-testid="plan-free">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold">{t(lang, 'tier_free')}</h2>
              <span className="badge">{t(lang, 'tier_free')}</span>
            </div>
            <div className="mt-2 text-2xl font-extrabold">$0</div>
            <p className="mut tiny mt-1">{t(lang, 'included_free')}</p>
            <ul className="mut mt-4 flex flex-1 flex-col gap-2" style={{ fontSize: 13 }}>
              {DEFAULT_BENEFITS.free.map((b) => (
                <li key={b} className="flex items-start gap-2">
                  <span style={{ color: 'var(--green)' }}>✓</span>
                  <span>{benefitLabel(lang, b)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 pt-2">
              {membership?.tier === 'free' || !membership ? (
                <span className="badge ok">{t(lang, 'current_plan')}</span>
              ) : null}
            </div>
          </article>

          {/* Paid Plans (Plus & Pro Monthly/Yearly) */}
          {plans.map((p) => {
            const isPro = p.tier === 'pro';
            const isYearly = p.interval === 'year';
            const canSubscribe = Boolean(p.paypal_plan_id) || paymentsReady;
            const benefits: string[] = Array.isArray(p.benefits?.items) ? p.benefits.items : DEFAULT_BENEFITS[p.tier];
            return (
              <article
                key={p.id}
                className={`panel flex flex-col p-5 ${isPro ? 'glow' : ''}`}
                style={isPro ? { borderColor: 'rgba(168,85,247,0.55)' } : undefined}
                data-testid={`plan-${p.tier}-${p.interval}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-extrabold flex items-center gap-2">
                    <span>{t(lang, TIER_KEY[p.tier])}</span>
                    <MemberBadge tier={p.tier} />
                  </h2>
                  {isYearly ? <span className="badge ok">{t(lang, 'save_yearly')}</span> : <span className="badge">{t(lang, 'per_month')}</span>}
                </div>
                <div className="mt-2 text-2xl font-extrabold">
                  {formatMoney(p.price_cents, p.currency, lang)}
                  <span className="mut" style={{ fontSize: 13 }}>
                    {isYearly ? t(lang, 'per_year') : t(lang, 'per_month')}
                  </span>
                </div>
                <ul className="mut mt-4 flex flex-1 flex-col gap-2" style={{ fontSize: 13 }}>
                  {benefits.map((b) => (
                    <li key={b} className="flex items-start gap-2">
                      <span style={{ color: isPro ? '#fde047' : 'var(--electric)' }}>✓</span>
                      <span>{benefitLabel(lang, b)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 pt-2">
                  {membership?.tier === p.tier && sub?.plan_id === p.id ? (
                    <span className="badge ok">{t(lang, 'current_plan')}</span>
                  ) : canSubscribe ? (
                    <SubscribeButton planId={p.id} label={t(lang, 'subscribe')} notConfigured={t(lang, 'payments_not_configured')} />
                  ) : (
                    <p className="mut mt-2" style={{ fontSize: 12 }} data-testid="plan-pending-note">{t(lang, 'payments_not_configured')}</p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
