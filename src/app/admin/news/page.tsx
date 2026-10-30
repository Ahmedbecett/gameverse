import type { Metadata } from 'next';
import { currentAdmin } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { q } from '@/lib/db';
import NewsAdminPanel from '@/components/admin/NewsAdminPanel';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin — News CMS', robots: { index: false, follow: false } };

export default async function AdminNewsPage() {
  const admin = await currentAdmin();
  if (!admin) redirect('/admin');
  const news = await q<{ id: number; kind: string; title_en: string; slug: string | null; created_at: string; updated_at: string | null }>(`SELECT id, kind, title_en, slug, created_at, updated_at FROM gameverse.news ORDER BY created_at DESC LIMIT 100`);
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-extrabold">News CMS</h1>
      <NewsAdminPanel news={news} />
    </div>
  );
}
