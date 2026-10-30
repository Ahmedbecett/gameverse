import type { Metadata } from 'next';
import Link from 'next/link';
import { q } from '@/lib/db';
import { prefs } from '@/lib/prefs';
import { t, type Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Studio News', description: 'Real GameVerse platform updates: partnerships, features and verification notes.', alternates: { canonical: '/news' } };

type NewsRow = { id: number; title_en: string; title_ar: string; title_fr: string; body_en: string; body_ar: string; body_fr: string; created_at: string; slug: string | null };
const pick = (r: NewsRow, lang: Lang, f: 'title' | 'body') => r[`${f}_${lang}` as keyof NewsRow] as string;

/* Platform blog: rows come from gameverse.news (real studio events, seeded by migration 005). */
export default async function NewsPage() {
  const { lang } = await prefs();
  const rows = await q<NewsRow>(`SELECT * FROM gameverse.news ORDER BY created_at DESC LIMIT 30`);
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-extrabold">{t(lang, 'news_title')}</h1>
      <p className="mut mt-2">{t(lang, 'news_sub')}</p>
      <div className="mt-6 flex flex-col gap-4" data-testid="news-list">
        {rows.map((r) => (
          <article key={r.id} className="panel glow p-6">
            <p className="mut tiny">{new Date(r.created_at).toISOString().slice(0, 10)}</p>
            <h2 className="mt-1 text-lg font-extrabold"><Link href={`/news/${r.slug ?? 'article-' + r.id}`} style={{ color: 'var(--text)' }} data-testid={`news-link-${r.id}`}>{pick(r, lang, 'title')}</Link></h2>
            <p className="mut mt-3" style={{ lineHeight: 1.8 }}>{pick(r, lang, 'body')}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
