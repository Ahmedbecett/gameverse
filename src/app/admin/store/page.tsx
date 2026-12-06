import type { Metadata } from 'next';
import { currentAdmin } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { q } from '@/lib/db';
import { ensureDefaultStoreCatalog } from '@/lib/store';
import { formatMoney } from '@/lib/money';
import StoreAdminPanel from '@/components/admin/StoreAdminPanel';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin — Store', robots: { index: false, follow: false } };

export default async function AdminStorePage() {
  const admin = await currentAdmin();
  if (!admin) redirect('/admin');
  await ensureDefaultStoreCatalog();
  const [products, orders] = await Promise.all([
    q<{ id: number; slug: string; kind: string; title: string; price_cents: number; compare_at_cents: number | null; currency: string; status: string }>(`SELECT id, slug, kind, title, price_cents, compare_at_cents, currency, status FROM gameverse.products ORDER BY created_at DESC`),
    q<{ id: string; status: string; total_cents: number; currency: string; created_at: string; email: string }>(`SELECT o.id, o.status, o.total_cents, o.currency, o.created_at, u.email FROM gameverse.orders o JOIN gameverse.users u ON u.id = o.user_id ORDER BY o.created_at DESC LIMIT 100`)
  ]);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-extrabold">Store administration</h1>
      <StoreAdminPanel products={products} orders={orders} money={formatMoney} />
    </div>
  );
}
