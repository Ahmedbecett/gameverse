import type { Metadata } from 'next';
import Link from 'next/link';
import { currentAdmin } from '@/lib/auth';
import AdminGate from './AdminGate';
import AdminLogout from './AdminLogout';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Studio admin', robots: { index: false, follow: false, noarchive: true, nosnippet: true } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await currentAdmin();
  if (!admin) return <AdminGate />;
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Studio <span style={{ color: 'var(--violet)' }}>admin</span></h1>
        <div className="flex items-center gap-3">
          <span className="badge ok">{admin.email}</span>
          <AdminLogout />
        </div>
      </div>
      <nav className="mt-4 flex flex-wrap gap-4 border-b pb-3" style={{ borderColor: 'var(--line)' }}>
        <Link className="navlink" href="/admin">Dashboard</Link>
        <Link className="navlink" href="/admin/games">Games</Link>
        <Link className="navlink" href="/admin/games/new">+ New game</Link>
        <Link className="navlink" href="/admin/categories">Categories</Link>
        <Link className="navlink" href="/admin/moderation">Moderation</Link>
      </nav>
      <div className="mt-6">{children}</div>
    </div>
  );
}
