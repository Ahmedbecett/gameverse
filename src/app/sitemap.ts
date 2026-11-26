import type { MetadataRoute } from 'next';
import { site } from '@/lib/seo';
import { q } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const games = await q<{ slug: string; updated_at: string | null; created_at: string }>(
    `SELECT slug, updated_at, created_at FROM gameverse.games WHERE status = 'published' ORDER BY id`);
  const statics: MetadataRoute.Sitemap = [
    { url: `${site.url}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${site.url}/games`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${site.url}/downloads`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${site.url}/original-games`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${site.url}/categories`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${site.url}/news`, changeFrequency: 'weekly', priority: 0.5 },
    { url: `${site.url}/leaderboards`, changeFrequency: 'daily', priority: 0.6 },
    { url: `${site.url}/challenges`, changeFrequency: 'daily', priority: 0.7 },
    { url: `${site.url}/developers`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${site.url}/about`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${site.url}/support`, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${site.url}/copyright`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${site.url}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${site.url}/terms`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${site.url}/press`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${site.url}/status`, changeFrequency: 'daily', priority: 0.3 },
    { url: `${site.url}/collections`, changeFrequency: 'daily', priority: 0.6 },
    { url: `${site.url}/game-of-the-day`, changeFrequency: 'daily', priority: 0.6 },
    { url: `${site.url}/partners`, changeFrequency: 'monthly', priority: 0.4 }
  ];
  // The play page is sign-in gated; index the public, informative game page instead.
  const gameUrls: MetadataRoute.Sitemap = games.map((g) => ({
    url: `${site.url}/games/${g.slug}`, lastModified: new Date(g.updated_at || g.created_at), changeFrequency: 'weekly' as const, priority: 0.8
  }));
  const news = await q<{ slug: string; updated_at: string | null; created_at: string }>(
    `SELECT slug, updated_at, created_at FROM gameverse.news ORDER BY created_at DESC`);
  const newsUrls: MetadataRoute.Sitemap = news.map((n) => ({
    url: `${site.url}/news/${n.slug}`, lastModified: new Date(n.updated_at ?? n.created_at), changeFrequency: 'monthly' as const, priority: 0.5
  }));
  const storeUrls: MetadataRoute.Sitemap = [
    { url: `${site.url}/store`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${site.url}/membership`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${site.url}/community`, changeFrequency: 'daily', priority: 0.6 }
  ];
  const profiles = await q<{ username: string }>(
    `SELECT username FROM gameverse.users WHERE profile_public = true AND username IS NOT NULL ORDER BY created_at`
  );
  const profileUrls: MetadataRoute.Sitemap = profiles.map((p) => ({ url: `${site.url}/players/${encodeURIComponent(p.username)}`, changeFrequency: 'weekly' as const, priority: 0.3 }));
  const collections = await q<{ slug: string }>(`SELECT slug FROM gameverse.collections WHERE active = true`);
  const products = await q<{ slug: string }>(`SELECT slug FROM gameverse.products WHERE status = 'published'`);
  return [...statics, ...gameUrls, ...newsUrls, ...storeUrls, ...profileUrls,
    ...collections.map((c) => ({ url: `${site.url}/collections/${c.slug}` })),
    ...products.map((p) => ({ url: `${site.url}/store/${p.slug}` }))];
}
