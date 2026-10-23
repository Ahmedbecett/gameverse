import type { Metadata } from 'next';
import { cookies, headers } from 'next/headers';
import './globals.css';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import { site, websiteJsonLd } from '@/lib/seo';
import JsonLd from '@/components/seo/JsonLd';
import AdSlot from '@/components/ads/AdSlot';
import AxiomAd from '@/components/ads/AxiomAd';
import PerchAd from '@/components/ads/PerchAd';
import SponsoredLinkAd from '@/components/ads/SponsoredLinkAd';
import SponsoredBannerAd from '@/components/ads/SponsoredBannerAd';
import InteractiveSponsoredLinkAd, { SecondInteractiveSponsoredLinkAd } from '@/components/ads/InteractiveSponsoredLinkAd';
import SponsoredShowcase from '@/components/ads/SponsoredShowcase';
import { prefs } from '@/lib/prefs';
import ConsentBanner from '@/components/consent/ConsentBanner';
import PageBeacon from '@/components/layout/PageBeacon';
import SwRegister from '@/components/layout/SwRegister';

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  /* R123 — third-party site ownership verification (Axiom) requested by the owner. */
  verification: { other: { 'axiom-verify': 'axiom-verify-sjhMX4m7X6hvS47ySkniHkVo' } },
  title: { default: `${site.name} — ${site.tagline}`, template: `%s · ${site.name}` },
  description: site.description,
  alternates: { canonical: '/' },
  openGraph: { title: `${site.name} — ${site.tagline}`, description: site.description, url: site.url, siteName: site.name, type: 'website' },
  twitter: { card: 'summary_large_image', title: `${site.name} — ${site.tagline}`, description: site.description },
  robots: { index: true, follow: true },
  /* R111 — PWA wiring: installable manifest + themed icons so mobile browsers and
     the native Android shell share one identity. */
  manifest: '/manifest.webmanifest',
  themeColor: '#0b0e1a',
  icons: { icon: '/icons/icon-192.png', apple: '/icons/icon-192.png' }
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { lang, theme } = await prefs();
  const adsOn = process.env.ADS_ENABLED === '1' && Boolean(process.env.ADSENSE_PUBLISHER);
  /* R101-A1 — Google Consent Mode v2: EEA/UK visitors without a saved choice get
     denied-by-default signals + a banner; everyone else (or a saved choice) resolves
     immediately. The stub runs before the AdSense script in document order. */
  const EEA = new Set(['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO', 'GB', 'CH']);
  const country = ((await headers()).get('x-vercel-ip-country') ?? '').toUpperCase();
  const saved = (await cookies()).get('gv_consent')?.value;
  const needChoice = EEA.has(country) && saved !== 'granted' && saved !== 'denied';
  const granted = saved === 'granted' || (!EEA.has(country) && saved !== 'denied');
  const cstate = granted ? 'granted' : 'denied';
  /* R124 — Axiom banner (zone AXM-0MZFMT5A), the owner's chosen replacement after
     Adsterra was removed in R122. Server-gated exactly like its predecessor:
     EEA consent first, excluded from the native WebView shell and from live play,
     admin and developer surfaces — gated off means zero HTML, zero requests. */
  const ua = ((await headers()).get('user-agent') ?? '');
  const gvPath = ((await headers()).get('x-gv-path') ?? '');
  const axiomOn =
    granted &&
    !/GameVerseApp\//i.test(ua) &&
    !gvPath.startsWith('/play') &&
    !gvPath.startsWith('/admin') &&
    !gvPath.startsWith('/dev');
  /* R127 — Perch direct ad space shares the exact same third-party-ad gate. */
  const perchOn = axiomOn;
  /* R128 — TinyAdz loader (apitiny, site 6ada88a5de32f6fb561b2e00): same gate.
     Their backend currently answers NOT_FOUND/disabled for this domain, so the
     loader exits cleanly until the owner verifies/activates the site in-panel. */
  const tinyOn = axiomOn;
  /* R129 — owner-supplied sponsored SmartLink, rendered only as a clearly
     labelled user-clicked link. It uses the shared consent/native-shell gate
     and a stricter route exclusion list: no gameplay, auth, account, admin,
     developer, offline or API surfaces. */
  const sponsoredLinkExcluded = ['/play', '/admin', '/dev', '/login', '/profile', '/register', '/forgot-password', '/reset-password', '/verify', '/offline', '/api']
    .some((prefix) => gvPath.startsWith(prefix));
  const sponsoredLinkOn = axiomOn && !sponsoredLinkExcluded;
  /* R130 — the 300×600 sponsored banner shares R129's stricter gate. */
  const sponsoredBannerOn = sponsoredLinkOn;
  /* R131/R133 — owner-directed interactive sponsored entry links. They
     share the strict R129 gate and render only labelled in-flow anchors. */
  const interactiveSponsoredLinkOn = sponsoredLinkOn;
  /* R132 — consolidate R129/R130/R131 into one large, page-sized in-flow
     showcase on the main discovery and game/download browsing surfaces.
     Other eligible public pages keep the earlier top-link + bottom-banner
     arrangement. This never widens the gate to auth, account, admin,
     developer or live-play routes, and exactly one banner frame renders. */
  const sponsoredShowcasePrefixes = [
    '/games', '/downloads', '/categories', '/collections', '/search',
    '/challenges', '/original-games', '/for-you', '/game-of-the-day',
    '/leaderboards', '/achievements', '/players'
  ];
  const sponsoredShowcasePath =
    gvPath === '/' ||
    sponsoredShowcasePrefixes.some((prefix) => gvPath === prefix || gvPath.startsWith(`${prefix}/`));
  const sponsoredShowcaseOn = sponsoredLinkOn && sponsoredShowcasePath;
  return (
    <html lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} data-theme={theme}>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag('consent','default',{ad_storage:'${cstate}',analytics_storage:'${cstate}',ad_user_data:'${cstate}',ad_personalization:'${cstate}',wait_for_update:400});`
          }}
        />
        {/* Official AdSense ownership snippet — hoisted by React 19 into every <head> for crawler verification.
            Renders no ad by itself; units stay locked behind env keys until Google approval. */}
        {adsOn ? <script async src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${process.env.ADSENSE_PUBLISHER}`} crossOrigin="anonymous" /> : null}
        <a className="sr-only" href="#main">Skip to content</a>
        <Header />
        {sponsoredShowcaseOn ? (
          <SponsoredShowcase lang={lang} />
        ) : (
          <>
            {sponsoredLinkOn ? <SponsoredLinkAd lang={lang} /> : null}
            {interactiveSponsoredLinkOn ? <InteractiveSponsoredLinkAd lang={lang} /> : null}
            {interactiveSponsoredLinkOn ? <SecondInteractiveSponsoredLinkAd lang={lang} /> : null}
          </>
        )}
        <main id="main" className="scroll-mt-24">{children}</main>
        <AdSlot slot="footer" />
        {!sponsoredShowcaseOn && sponsoredBannerOn ? <SponsoredBannerAd lang={lang} /> : null}
        {axiomOn ? (
          <>
            <AxiomAd />
            <script async src="https://cdn.axiomads.io/serve.js" />
          </>
        ) : null}
        {perchOn ? <PerchAd /> : null}
        {tinyOn ? (
          <script async src="https://cdn.apitiny.net/scripts/v2.0/main.js" data-site-id="6ada88a5de32f6fb561b2e00" data-test-mode="false" />
        ) : null}
        <Footer />
        <JsonLd data={websiteJsonLd()} />
        {needChoice ? <ConsentBanner lang={lang} /> : null}
        <PageBeacon />
        {/* R118 — offline layer: caches the shell + visited pages so original games keep working without a network. */}
        <SwRegister />
      </body>
    </html>
  );
}
