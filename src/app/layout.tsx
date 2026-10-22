import type { Metadata } from 'next';
import { cookies, headers } from 'next/headers';
import './globals.css';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import { site, websiteJsonLd } from '@/lib/seo';
import JsonLd from '@/components/seo/JsonLd';
import AdSlot from '@/components/ads/AdSlot';
import { prefs } from '@/lib/prefs';
import ConsentBanner from '@/components/consent/ConsentBanner';
import PageBeacon from '@/components/layout/PageBeacon';
import SwRegister from '@/components/layout/SwRegister';

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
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
  /* R119 — Adsterra: قناة الإيراد الفعلية بقرار المالك (لا انتظار لقبول Google).
     وحدة script-only تُرسم خادمياً لضبط دقيق لكل مسار: مستثناة من شاشات اللعب
     المباشر والإدارة والمطورين، ومن غلاف WebView الأصلي (سياسة كشبكة AdSense)،
     ومشروطة بالموافقة في دول المنطقة الاقتصادية الأوروبية. */
  const ua = ((await headers()).get('user-agent') ?? '');
  const gvPath = ((await headers()).get('x-gv-path') ?? '');
  const adsterraOn =
    granted &&
    !/GameVerseApp\//i.test(ua) &&
    !gvPath.startsWith('/play') &&
    !gvPath.startsWith('/admin') &&
    !gvPath.startsWith('/dev');
  const cstate = granted ? 'granted' : 'denied';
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
        <main id="main">{children}</main>
        <AdSlot slot="footer" />
        <Footer />
        <JsonLd data={websiteJsonLd()} />
        {needChoice ? <ConsentBanner lang={lang} /> : null}
        <PageBeacon />
        {/* R118 — offline layer: caches the shell + visited pages so original games keep working without a network. */}
        <SwRegister />
        {adsterraOn ? <script data-cfasync="false" src="https://abscloud.org/1/02c32576dd6e44fca07d84fbad13b3e0" /> : null}
      </body>
    </html>
  );
}
