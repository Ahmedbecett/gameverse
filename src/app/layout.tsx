import type { Metadata } from 'next';
import './globals.css';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import { site, websiteJsonLd } from '@/lib/seo';
import JsonLd from '@/components/seo/JsonLd';
import AdSlot from '@/components/ads/AdSlot';
import { prefs } from '@/lib/prefs';

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name} — ${site.tagline}`, template: `%s · ${site.name}` },
  description: site.description,
  alternates: { canonical: '/' },
  openGraph: { title: `${site.name} — ${site.tagline}`, description: site.description, url: site.url, siteName: site.name, type: 'website' },
  twitter: { card: 'summary_large_image', title: `${site.name} — ${site.tagline}`, description: site.description },
  robots: { index: true, follow: true }
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { lang, theme } = await prefs();
  const adsOn = process.env.ADS_ENABLED === '1' && Boolean(process.env.ADSENSE_PUBLISHER);
  return (
    <html lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} data-theme={theme}>
      <body>
        {/* Official AdSense ownership snippet — hoisted by React 19 into every <head> for crawler verification.
            Renders no ad by itself; units stay locked behind env keys until Google approval. */}
        {adsOn ? <script async src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${process.env.ADSENSE_PUBLISHER}`} crossOrigin="anonymous" /> : null}
        <a className="sr-only" href="#main">Skip to content</a>
        <Header />
        <main id="main">{children}</main>
        <AdSlot slot="footer" />
        <Footer />
        <JsonLd data={websiteJsonLd()} />
      </body>
    </html>
  );
}
