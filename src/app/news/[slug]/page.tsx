import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { prefs } from '@/lib/prefs';
import { t, type Lang } from '@/lib/i18n';
import { getNewsBySlug, type NewsRow } from '@/lib/devstats';
import { site } from '@/lib/seo';
import Breadcrumbs from '@/components/seo/Breadcrumbs';

export const dynamic = 'force-dynamic';

const pick = (r: NewsRow, lang: Lang, f: 'title' | 'body') => (r[`${f}_${lang === 'ar' || lang === 'fr' ? lang : 'en'}` as keyof NewsRow] as string);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const r = await getNewsBySlug(slug);
  if (!r) return { title: 'Not found — GameVerse' };
  return {
    title: `${r.title_en} — GameVerse News`,
    description: r.body_en.slice(0, 155),
    alternates: {
      canonical: `/news/${r.slug}`,
      languages: { en: `/news/${r.slug}`, ar: `/news/${r.slug}?lang=ar`, fr: `/news/${r.slug}?lang=fr` }
    }
  };
}

/* Article page with NewsArticle structured data (real dates, real author = the studio). */
export default async function NewsArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { lang } = await prefs();
  const r = await getNewsBySlug(slug);
  if (!r) notFound();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': r.kind === 'review' ? 'Review' : r.kind === 'guide' ? 'Article' : 'NewsArticle',
    headline: pick(r, lang, 'title'),
    datePublished: r.created_at,
    dateModified: r.updated_at ?? r.created_at,
    author: { '@type': 'Organization', name: 'GameVerse Studio' },
    mainEntityOfPage: `${site.url}/news/${r.slug}`,
    inLanguage: lang
  };
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { href: '/news', label: t(lang, 'news_title') }, { label: pick(r, lang, 'title') }]} />
      <article data-testid="news-article">
        <p className="mut tiny">{new Date(r.created_at).toISOString().slice(0, 10)} · <span className="badge">{r.kind}</span></p>
        <h1 className="mt-2 text-2xl font-extrabold">{pick(r, lang, 'title')}</h1>
        <div className="mut mt-4" style={{ lineHeight: 1.9, whiteSpace: 'pre-wrap' }}>{pick(r, lang, 'body')}</div>
      </article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </div>
  );
}
