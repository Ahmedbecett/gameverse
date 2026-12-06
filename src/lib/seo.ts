import { LANGS } from './i18n';

export const site = {
  name: 'GameVerse',
  tagline: 'The whole world in one place — Games · Stores · Community · Earnings',
  description: 'GameVerse is a global gaming platform: play original HTML5 games instantly in your browser, download open-source titles from official sources, join a worldwide players community, and discover a complete store with secure payments.',
  url: (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://gameverse.dpdns.org').replace(/\/$/, ''),
  locale: 'en_US'
};

/* hreflang alternates for the cookie+query locale system (R101-A2):
   clean URL = English (x-default), ?lang=xx = other locales. */
export function langAlternates(path: string): Record<string, string> {
  const out: Record<string, string> = { 'x-default': path, en: path };
  for (const l of LANGS) if (l !== 'en') out[l] = `${path}?lang=${l}`;
  return out;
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
    author: { '@type': 'Organization', name: g.developer || 'GameVerse Studio' },
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
  };
  if (g.ratingAvg && g.ratingCount && g.ratingCount > 0) {
    obj.aggregateRating = { '@type': 'AggregateRating', ratingValue: g.ratingAvg, ratingCount: g.ratingCount };
  }
  return obj;
}
