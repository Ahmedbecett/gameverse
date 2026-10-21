'use client';
import Link from 'next/link';
import { useState } from 'react';
import { t, type Lang } from '@/lib/i18n';

/* R101-A1: EEA consent banner (Google Consent Mode v2).
   Server decides WHEN to show it (EEA visitor without a saved choice); this
   component records the choice in a first-party cookie and updates the consent
   state live via the gtag stub hoisted in the root layout. */
export default function ConsentBanner({ lang }: { lang: Lang }) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  const choose = (choice: 'granted' | 'denied') => {
    try {
      document.cookie = `gv_consent=${choice};path=/;max-age=${180 * 86400};SameSite=Lax;Secure`;
      const g = window as unknown as { gtag?: (...a: unknown[]) => void };
      g.gtag?.('consent', 'update', {
        ad_storage: choice, analytics_storage: choice, ad_user_data: choice, ad_personalization: choice
      });
    } catch { /* private mode: choice simply not persisted */ }
    setHidden(true);
  };
  return (
    <div data-testid="consent-banner" role="dialog" aria-modal="false" aria-label={t(lang, 'consent_title')}
      className="panel glow p-4"
      style={{ position: 'fixed', bottom: 16, left: '50%', transform: 'translateX(-50%)', width: 'min(560px, calc(100vw - 24px))', zIndex: 60 }}>
      <p className="font-bold" style={{ fontSize: 15 }}>{t(lang, 'consent_title')}</p>
      <p className="mut tiny mt-1">{t(lang, 'consent_text')}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button className="btn small green" onClick={() => choose('granted')}>{t(lang, 'consent_accept')}</button>
        <button className="btn ghost small" onClick={() => choose('denied')}>{t(lang, 'consent_reject')}</button>
        <Link className="tiny mut" href="/privacy" style={{ marginLeft: 'auto' }}>{t(lang, 'consent_more')}</Link>
      </div>
    </div>
  );
}
