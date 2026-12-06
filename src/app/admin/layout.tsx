import type { Metadata } from 'next';
import Link from 'next/link';
import { currentAdmin } from '@/lib/auth';
import { t } from '@/lib/i18n';
import { prefs } from '@/lib/prefs';
import AdminGate from './AdminGate';
import AdminLogout from './AdminLogout';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Studio admin', robots: { index: false, follow: false, noarchive: true, nosnippet: true } };

/* Complete 12-item Studio Admin navigation covering every subsystem in GameVerse. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await currentAdmin();
  if (!admin) return <AdminGate />;
  const { lang } = await prefs();
  const items = [
    { href: '/admin', label: 'Dashboard', icon: <path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 8h6V4h-6z" /> },
    { href: '/admin/games', label: 'Games catalog', icon: <path d="M7 8h10a4 4 0 0 1 4 4v3a3 3 0 0 1-5.4 1.8L14 15h-4l-1.6 1.8A3 3 0 0 1 3 15v-3a4 4 0 0 1 4-4z" /> },
    { href: '/admin/games/new', label: '+ New game', icon: <path d="M12 5v14M5 12h14" /> },
    { href: '/admin/categories', label: t(lang, 'categories'), icon: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" /> },
    { href: '/admin/collections', label: 'Collections & GOTD', icon: <path d="M12 2l3 7h7l-5.5 4.5L18.5 21 12 16.5 5.5 21l2-7.5L2 9h7z" /> },
    { href: '/admin/store', label: 'Store & refunds', icon: <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.5L21 7H6.2M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM17 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z" /> },
    { href: '/admin/memberships', label: 'Memberships', icon: <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" /> },
    { href: '/admin/community', label: 'Community mod', icon: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /> },
    { href: '/admin/news', label: 'News CMS', icon: <path d="M4 5h16v14H4zM8 9h8M8 13h8M8 17h5" /> },
    { href: '/admin/submissions', label: 'Dev submissions', icon: <path d="M8 6l-5 6 5 6M16 6l5 6-5 6M13 4l-2 16" /> },
    { href: '/admin/partnerships', label: 'Partnerships', icon: <path d="M8 12l3 3 5-6M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0" /> },
    { href: '/admin/moderation', label: 'Reviews & inbox', icon: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /> },
    { href: '/admin/analytics', label: 'Traffic & revenue', icon: <path d="M3 3v18h18M7 16l4-5 4 3 5-7" /> },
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
              <Link key={it.href} className="navlink flex items-center gap-2" href={it.href} style={{ padding: '8px 8px', borderRadius: 8 }}>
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
