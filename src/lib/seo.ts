import type { Metadata } from 'next';
import { LANGS, type Lang } from './i18n';
import { prefs } from './prefs';
import { canonicalOrigin } from './origin';

/* Official origin follows NEXT_PUBLIC_SITE_URL (https://gameverse.dpdns.org in production). */
export const OFFICIAL_SITE_URL = canonicalOrigin();

export const site = {
  name: 'GameVerse',
  tagline: 'The whole world in one place — Games · Store · Community · Memberships',
  description: 'GameVerse is a 100% ad-free global gaming platform: play 26 original HTML5 games instantly in your browser, download verified open-source titles, join a worldwide players community, and unlock digital store items & VIP memberships.',
  url: canonicalOrigin(),
  contactEmail: process.env.CONTACT_EMAIL ?? process.env.ADMIN_EMAIL ?? 'ahmedbecetti41@gmail.com',
  contactWhatsapp: process.env.CONTACT_WHATSAPP ?? '213784302071',
  contactWhatsappDisplay: process.env.CONTACT_WHATSAPP_DISPLAY ?? '+213 784 302 071',
  telegramUrl: process.env.TELEGRAM_URL ?? 'https://t.me/GameVerseGames',
  locale: 'en_US'
};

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

export async function localizedAlternates(path: string): Promise<Metadata['alternates']> {
  return langAlternates(path, (await prefs()).lang);
}

export function publicOrigin(req?: { url: string }): string {
  const configured = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '');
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
