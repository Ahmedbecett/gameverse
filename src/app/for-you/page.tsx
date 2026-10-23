import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { personalizedHome } from '@/lib/personalized';
import { ForYouDashboard } from '@/components/games/PersonalizedSections';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'For You — GameVerse',
  description: 'Your personal GameVerse hub: continue playing, clear your favorites backlog and discover explainable recommendations from real activity.',
  robots: { index: false, follow: false }
};

/** Private discovery hub built from the signed-in player's recorded activity only. */
export default async function ForYouPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  const { lang } = await prefs();
  const data = await personalizedHome(user.id);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8" data-testid="for-you-page">
      <div className="hero-bg panel glow p-6 md:p-8" style={{ marginBottom: 28 }}>
        <p className="tiny" style={{ color: 'var(--electric)', fontWeight: 800 }}>✦ {t(lang, 'nav_for_you')}</p>
        <h1 className="mt-2 text-3xl font-extrabold md:text-4xl">{t(lang, 'for_you_title')}</h1>
        <p className="mut tiny mt-3" style={{ maxWidth: 760, lineHeight: 1.8 }}>{t(lang, 'for_you_sub')}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link className="btn small" href="/games">{t(lang, 'browse_games')}</Link>
          <Link className="btn small ghost" href="/profile">{t(lang, 'nav_profile')}</Link>
          <Link className="btn small ghost" href="/achievements">{t(lang, 'achievements')}</Link>
        </div>
      </div>
      <ForYouDashboard data={data} lang={lang} />
    </main>
  );
}
