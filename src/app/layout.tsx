import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import './globals.css';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import { site, websiteJsonLd, localizedPath } from '@/lib/seo';
import JsonLd from '@/components/seo/JsonLd';
import AdSlot from '@/components/ads/AdSlot';
import AxiomAd from '@/components/ads/AxiomAd';
import PerchAd from '@/components/ads/PerchAd';
import SponsoredCard from '@/components/ads/SponsoredCard';
import PartnerSlot from '@/components/ads/PartnerSlot';
import { adsense, adGate, networkEnabled } from '@/lib/ads';
import { prefs } from '@/lib/prefs';
import ConsentBanner from '@/components/consent/ConsentBanner';
import PageBeacon from '@/components/layout/PageBeacon';
import SwRegister from '@/components/layout/SwRegister';

/* The canonical is derived from the middleware-provided pathname so pages
   without their own metadata never accidentally canonicalise to the homepage.
   Child pages still override it with their own (localised) alternates. */
export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const path = requestHeaders.get('x-gv-path') ?? '/';
  const { lang } = await prefs();
  return {
    metadataBase: new URL(site.url),
    /* Kept for the existing Axiom Ads site-ownership verification (harmless meta tag). */
    verification: { other: { 'axiom-verify': 'axiom-verify-sjhMX4m7X6hvS47ySkniHkVo' } },
    title: { default: `${site.name} — ${site.tagline}`, template: `%s · ${site.name}` },
    description: site.description,
    alternates: { canonical: localizedPath(path, lang) },
    openGraph: {
      title: `${site.name} — ${site.tagline}`,
      description: site.description,
      url: site.url,
      siteName: site.name,
      type: 'website'
    },
    twitter: { card: 'summary_large_image', title: `${site.name} — ${site.tagline}`, description: site.description },
    robots: { index: true, follow: true },
    manifest: '/manifest.webmanifest',
    icons: {
      icon: [
        { url: '/favicon.ico', sizes: 'any' },
        { url: '/icons/icon-192.png', type: 'image/png', sizes: '192x192' }
      ],
      apple: '/icons/icon-192.png',
      shortcut: '/favicon.ico'
    }
  };
}

export const viewport: Viewport = {
  themeColor: '#0b0e1a',
  colorScheme: 'dark light' as const
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { lang, theme } = await prefs();

  /* R101-A1 — Google Consent Mode v2: EEA/UK visitors without a saved choice get
     denied-by-default signals + a banner; everyone else (or a saved choice)
     resolves immediately. The stub runs before every ad script in document order. */
  const EEA = new Set([
    'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE',
    'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS',
    'LI', 'NO', 'GB', 'CH'
  ]);
  const requestHeaders = await headers();
  const country = (requestHeaders.get('x-vercel-ip-country') ?? '').toUpperCase();
  const saved = (await cookies()).get('gv_consent')?.value;
  const needChoice = EEA.has(country) && saved !== 'granted' && saved !== 'denied';
  const granted = saved === 'granted' || (!EEA.has(country) && saved !== 'denied');
  const cstate = granted ? 'granted' : 'denied';

  /* R134 — one gate for every ad surface: consent + not the native shell + not an
     ad-free route (play / auth / account / admin / developer / offline / api).
     Gate closed ⇒ zero ad HTML, zero ad requests. */
  const gate = adGate({
    path: requestHeaders.get('x-gv-path') ?? '',
    granted,
    userAgent: requestHeaders.get('user-agent') ?? ''
  });

  const axiomOn = gate.networks && networkEnabled('axiom');
  const perchOn = gate.networks && networkEnabled('perch');
  const tinyOn = gate.networks && networkEnabled('apitiny');

  return (
    <html lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} data-theme={theme}>
      <body>
        {/* One lightweight, animated cosmic layer for every route. Three tiny WebP
            variants keep first paint fast; decorative only, never in the a11y tree. */}
        <link rel="preload" as="image" href="/marketing/game-store-hero-800.webp?v=gv3" media="(max-width: 640px)" />
        <link rel="preload" as="image" href="/marketing/game-store-hero-1400.webp?v=gv3" media="(min-width: 641px)" />
        <div className="site-cosmos" aria-hidden="true">
          <picture>
            <source media="(max-width: 640px)" srcSet="/marketing/game-store-hero-800.webp?v=gv3" />
            <source media="(max-width: 1400px)" srcSet="/marketing/game-store-hero-1400.webp?v=gv3" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/marketing/game-store-hero-1672.webp?v=gv3" alt="" decoding="async" fetchPriority="high" />
          </picture>
          <span className="cosmos-orb cosmos-orb-a" />
          <span className="cosmos-orb cosmos-orb-b" />
          <span className="cosmos-scan" />
        </div>
        <div className="site-shell">
        <script
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag('consent','default',{ad_storage:'${cstate}',analytics_storage:'${cstate}',ad_user_data:'${cstate}',ad_personalization:'${cstate}',wait_for_update:400});`
          }}
        />
        {/* Official AdSense ownership snippet — hoisted by React into the document head.
            Renders no ad by itself; units stay locked behind env keys until Google approval. */}
        {gate.adsense ? (
          <script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsense.publisher}`}
            crossOrigin="anonymous"
          />
        ) : null}
        <a className="sr-only" href="#main">Skip to content</a>
        <Header />
        {gate.sponsors ? <SponsoredCard lang={lang} /> : null}
        <main id="main" className="scroll-mt-24">{children}</main>
        <PartnerSlot />
        <AdSlot slot="footer" />
        {axiomOn ? (
          <>
            <AxiomAd />
            <script async src="https://cdn.axiomads.io/serve.js" />
          </>
        ) : null}
        {perchOn ? <PerchAd /> : null}
        {tinyOn ? (
          <script
            async
            src="https://cdn.apitiny.net/scripts/v2.0/main.js"
            data-site-id={process.env.NEXT_PUBLIC_APITINY_SITE_ID ?? ''}
            data-test-mode="false"
          />
        ) : null}
        <Footer />
        <JsonLd data={websiteJsonLd()} />
        {needChoice ? <ConsentBanner lang={lang} /> : null}
        <PageBeacon />
        {/* R118 — offline layer: caches the shell + visited pages so original games keep working without a network. */}
        <SwRegister />
        </div>
      </body>
    </html>
  );
}
