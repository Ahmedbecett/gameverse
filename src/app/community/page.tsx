import type { Metadata } from 'next';
import Link from 'next/link';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { currentUser } from '@/lib/auth';
import { hasBenefit } from '@/lib/membership';
import { unreadNotificationCount } from '@/lib/community';
import { q } from '@/lib/db';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import CommunityFeed from '@/components/community/Feed';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Community — GameVerse', alternates: { canonical: '/community' } };

export default async function CommunityPage() {
  const { lang } = await prefs();
  const user = await currentUser();
  const [canPost, unread, games] = await Promise.all([
    user ? hasBenefit(user, 'community_post') : Promise.resolve(false),
    user ? unreadNotificationCount(user.id) : Promise.resolve(0),
    q<{ id: number; title: string }>(`SELECT id, title FROM gameverse.games WHERE status = 'published' ORDER BY title ASC LIMIT 80`)
  ]);
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'community_title') }]} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold">{t(lang, 'community_title')}</h1>
        <div className="flex items-center gap-2">
          <Link className="btn ghost small" href="/leaderboards">{t(lang, 'nav_lead')}</Link>
          {user ? (
            <Link className="btn ghost small flex items-center gap-1.5" href="/notifications">
              <span>🔔 {t(lang, 'notifications_title')}</span>
              {unread > 0 ? <span className="badge ok">{unread}</span> : null}
            </Link>
          ) : null}
        </div>
      </div>
      <p className="mut mt-2">{t(lang, 'community_feed_sub')}</p>
      <CommunityFeed
        me={user ? { id: user.id, username: user.username, canPost } : null}
        games={games}
        labels={{
          placeholder: t(lang, 'post_placeholder'),
          submit: t(lang, 'post_submit'),
          signIn: t(lang, 'sign_in_hint'),
          signInBtn: t(lang, 'sign_in'),
          empty: t(lang, 'empty_feed'),
          reply: t(lang, 'reply'),
          replyBtn: t(lang, 'reply_send'),
          report: t(lang, 'report'),
          reportReason: t(lang, 'report_reason'),
          needMembership: t(lang, 'posting_needs_membership'),
          tagGame: t(lang, 'tag_game_optional'),
          follow: t(lang, 'follow_btn'),
          following: t(lang, 'following_btn'),
          upgrade: t(lang, 'upgrade_membership')
        }}
      />
    </div>
  );
}
