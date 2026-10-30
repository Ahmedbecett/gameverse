import type { Metadata } from 'next';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { currentUser } from '@/lib/auth';
import { hasBenefit } from '@/lib/membership';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import CommunityFeed from '@/components/community/Feed';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Community — GameVerse', alternates: { canonical: '/community' } };

export default async function CommunityPage() {
  const { lang } = await prefs();
  const user = await currentUser();
  const canPost = user ? await hasBenefit(user, 'community_post') : false;
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Breadcrumbs items={[{ href: '/', label: t(lang, 'nav_home') }, { label: t(lang, 'community_title') }]} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold">{t(lang, 'community_title')}</h1>
        {user ? <a className="btn ghost small" href="/notifications">{t(lang, 'notifications_title')}</a> : null}
      </div>
      <p className="mut mt-2">{t(lang, 'community_feed_sub')}</p>
      <CommunityFeed
        me={user ? { id: user.id, username: user.username, canPost } : null}
        labels={{
          placeholder: t(lang, 'post_placeholder'), submit: t(lang, 'post_submit'), signIn: t(lang, 'sign_in_hint'),
          signInBtn: t(lang, 'sign_in'), empty: t(lang, 'empty_feed'), reply: t(lang, 'reply'), replyBtn: t(lang, 'reply_send'),
          report: t(lang, 'report'), reportReason: t(lang, 'report_reason'), needMembership: t(lang, 'posting_needs_membership')
        }}
      />
    </div>
  );
}
