import type { Metadata } from 'next';
import { LANGS, type Lang } from './i18n';
import { prefs } from './prefs';
import { canonicalOrigin } from './origin';

/* Official origin follows NEXT_PUBLIC_SITE_URL (https://gameverse.dpdns.org in production). */
export const OFFICIAL_SITE_URL = canonicalOrigin();

export const site = {
  name: 'GameVerse',
  tagline: 'The whole world in one place — Games · Stores · Community · Earnings',
  description: 'GameVerse is a global gaming platform: play 25 original HTML5 games instantly in your browser, download open-source titles from official sources, join a worldwide players community, and discover a complete store with secure payments.',
  url: canonicalOrigin(),
  contactEmail: process.env.CONTACT_EMAIL ?? process.env.ADMIN_EMAIL ?? 'ahmedbecetti41@gmail.com',
  contactWhatsapp: process.env.CONTACT_WHATSAPP ?? '213784302071',
  contactWhatsappDisplay: process.env.CONTACT_WHATSAPP_DISPLAY ?? '+213 784 302 071',
  telegramUrl: process.env.TELEGRAM_URL ?? 'https://t.me/GameVerseGames',
  locale: 'en_US'
};

/* R101-A2 / indexing fix 2026-11-19
   Locales are persisted in a cookie but exposed as ?lang=xx so a user can share
   a link. Google treats each of those URLs as a real page: it must therefore
   SELF-canonicalise (Google's hreflang guidance), otherwise Search Console
   reports "Alternate page with proper canonical tag" and drops it from the
   index. x-default (and English) always point at the clean URL. */
export function localizedPath(path: string, lang: Lang = 'en'): string {
  if (lang === 'en') return path;
  const [pathname, query = ''] = path.split('?');
  const params = new URLSearchParams(query);
  params.set('lang', lang);
  return `${pathname}?${params.toString()}`;
}

export function langAlternates(path: string, lang: Lang = 'en'): Metadata['alternates'] {
  const languages: Record<string, string> = { 'x-default': path };
  for (const l of LANGS) languages[l] = localizedPath(path, l);
  return { canonical: localizedPath(path, lang), languages };
}

/* Async wrapper for metadata functions: the middleware forwards the effective
   locale in x-gv-lang so ?lang=xx works on the very first (cookie-less) hit. */
export async function localizedAlternates(path: string): Promise<Metadata['alternates']> {
  return langAlternates(path, (await prefs()).lang);
}

/* Server-side callbacks (PayPal return/cancel, HTTP Referer for trusted checks)
   must follow the same canonical origin as the public site. */
export function publicOrigin(req?: { url: string }): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
  if (configured) return configured;
  return req ? new URL(req.url).origin : canonicalOrigin();
}

export function websiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: site.name,
    url: site.url,
    description: site.description,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${site.url}/games?q={search_term_string}`,
      'query-input': 'required name=search_term_string'
    }
  };
}

export function videoGameJsonLd(g: {
  title: string; slug: string; description: string; cover: string; developer: string;
  platforms: string[]; ratingAvg?: number | null; ratingCount?: number | null;
}) {
  const obj: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'VideoGame',
    name: g.title,
    description: g.description,
    url: `${site.url}/games/${g.slug}`,
    image: g.cover.startsWith('http') ? g.cover : `${site.url}${g.cover}`,
    gamePlatform: g.platforms.map((p) => (p === 'Web' ? 'WebBrowser' : p)),
    author: { '@type': 'Organization', name: g.developer || 'GameVerse Studio' }
  };
  if (g.ratingAvg && g.ratingCount && g.ratingCount > 0) {
    obj.aggregateRating = { '@type': 'AggregateRating', ratingValue: g.ratingAvg, ratingCount: g.ratingCount };
  }
  return obj;
}
