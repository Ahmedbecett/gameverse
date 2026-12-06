import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { currentUser } from '@/lib/auth';
import { notificationsFor } from '@/lib/community';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import MarkReadButton from '@/components/community/MarkReadButton';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Notifications — GameVerse', robots: { index: false, follow: false } };

export default async function NotificationsPage() {
  const user = await currentUser();
  if (!user) redirect('/login?next=/notifications');
  const { lang } = await prefs();
  const items = await notificationsFor(user);
  const hasUnread = items.some((n) => !n.read_at);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'notifications_title') }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">{t(lang, 'notifications_title')}</h1>
        {hasUnread ? <MarkReadButton label={t(lang, 'mark_all_read')} /> : null}
      </div>
      {items.length === 0 ? <p className="mut mt-4" data-testid="notifications-empty">—</p> : (
        <div className="panel mt-4 divide-y" style={{ borderColor: 'var(--line)' }} data-testid="notifications-list">
          {items.map((n) => (
            <div key={n.id} className="flex items-center gap-3 p-3.5" style={{ opacity: n.read_at ? 0.65 : 1 }}>
              {!n.read_at ? <span style={{ width: 8, height: 8, borderRadius: 999, background: 'var(--electric)', flexShrink: 0 }} aria-hidden="true" /> : null}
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
