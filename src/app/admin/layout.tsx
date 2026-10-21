import type { Metadata } from 'next';
import Link from 'next/link';
import { currentAdmin } from '@/lib/auth';
import { t } from '@/lib/i18n';
import { prefs } from '@/lib/prefs';
import AdminGate from './AdminGate';
import AdminLogout from './AdminLogout';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Studio admin', robots: { index: false, follow: false, noarchive: true, nosnippet: true } };

/* Mockup admin screen: dark sidebar menu + content panel on the side. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await currentAdmin();
  if (!admin) return <AdminGate />;
  const { lang } = await prefs();
  const items = [
    { href: '/admin', label: 'Dashboard', icon: <path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 8h6V4h-6z" /> },
    { href: '/admin/games', label: 'Games', icon: <path d="M7 8h10a4 4 0 0 1 4 4v3a3 3 0 0 1-5.4 1.8L14 15h-4l-1.6 1.8A3 3 0 0 1 3 15v-3a4 4 0 0 1 4-4z" /> },
    { href: '/admin/games/new', label: '+ New game', icon: <path d="M12 5v14M5 12h14" /> },
    { href: '/admin/categories', label: t(lang, 'categories'), icon: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" /> },
    { href: '/admin/submissions', label: 'Dev submissions', icon: <path d="M8 6l-5 6 5 6M16 6l5 6-5 6M13 4l-2 16" /> },
    { href: '/admin/partnerships', label: 'Partnerships', icon: <path d="M8 12l3 3 5-6M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0" /> },
    { href: '/admin/moderation', label: 'Moderation & inbox', icon: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /> },
    { href: '/', label: t(lang, 'view_site'), icon: <path d="M10 14 21 3M21 3h-7M21 3v7M19 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h6" /> }
  ];
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Studio <span style={{ color: 'var(--violet)' }}>admin</span></h1>
        <div className="flex items-center gap-3">
          <span className="badge ok">{admin.email}</span>
          <AdminLogout />
        </div>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="panel glow h-fit p-4" data-testid="admin-sidebar">
          <nav className="flex flex-col gap-1">
            {items.map((it) => (
              <Link key={it.href} className="navlink flex items-center gap-2" href={it.href} style={{ padding: '9px 8px', borderRadius: 8 }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--electric)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{it.icon}</svg>
                {it.label}
              </Link>
            ))}
          </nav>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
