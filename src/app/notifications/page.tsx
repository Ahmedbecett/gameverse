import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { currentUser } from '@/lib/auth';
import { notificationsFor } from '@/lib/community';
import Breadcrumbs from '@/components/seo/Breadcrumbs';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Notifications — GameVerse', robots: { index: false, follow: false } };

export default async function NotificationsPage() {
  const user = await currentUser();
  if (!user) redirect('/login?next=/notifications');
  const { lang } = await prefs();
  const items = await notificationsFor(user);
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'notifications_title') }]} />
      <h1 className="text-2xl font-extrabold">{t(lang, 'notifications_title')}</h1>
      {items.length === 0 ? <p className="mut mt-4" data-testid="notifications-empty">—</p> : (
        <div className="panel mt-4 divide-y" style={{ borderColor: 'var(--line)' }} data-testid="notifications-list">
          {items.map((n) => (
            <div key={n.id} className="flex items-center gap-3 p-3" style={{ opacity: n.read_at ? 0.6 : 1 }}>
              <span className="badge">{n.kind}</span>
              {n.link ? <Link href={n.link} style={{ color: 'var(--text)' }}>{n.body || n.kind}</Link> : <span>{n.body}</span>}
              <span className="mut ms-auto" style={{ fontSize: 12 }}>{new Date(n.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
