import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import './globals.css';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import { site, websiteJsonLd, localizedPath } from '@/lib/seo';
import JsonLd from '@/components/seo/JsonLd';
import { prefs } from '@/lib/prefs';
import PageBeacon from '@/components/layout/PageBeacon';
import SwRegister from '@/components/layout/SwRegister';
import RouteAnnouncer from '@/components/layout/RouteAnnouncer';
import PwaInstall from '@/components/layout/PwaInstall';

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const path = requestHeaders.get('x-gv-path') ?? '/';
  const { lang } = await prefs();
  return {
    metadataBase: new URL(site.url),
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
    },
    appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'GameVerse' }
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0b0e1a',
  colorScheme: 'dark light' as const
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { lang, theme } = await prefs();

  return (
    <html lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} data-theme={theme}>
      <body>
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
        <div className="site-shell flex min-h-screen flex-col">
          <a className="sr-only" href="#main">Skip to content</a>
          <Header />
          <main id="main" className="flex-1 scroll-mt-24">{children}</main>
          <Footer />
          <JsonLd data={websiteJsonLd()} />
          <PageBeacon />
          <SwRegister />
          <PwaInstall />
          <RouteAnnouncer />
        </div>
      </body>
    </html>
  );
}
