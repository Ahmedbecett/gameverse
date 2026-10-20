import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Terms of Use', description: 'GameVerse terms of use.', alternates: { canonical: '/terms' }, robots: { index: true, follow: true } };

export default function Terms() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10" style={{ lineHeight: 1.8 }}>
      <h1 className="text-3xl font-extrabold">Terms of Use</h1>
      <p className="mut tiny">Last updated: 2026-10-20</p>
      <h2 className="mt-6 text-xl font-bold">Original games</h2>
      <p>Games published by GameVerse Studio are our original work. You may play them free for personal use; redistribution or resale is not permitted.</p>
      <h2 className="mt-4 text-xl font-bold">Third-party games</h2>
      <p>Downloadable titles remain the property of their developers and are offered under their own open-source licences. GameVerse links official release artifacts only and never re-hosts, modifies or re-distributes third-party binaries. If you believe a link or listing infringes your rights, contact ahmedbecetti41@gmail.com and we will act promptly.</p>
      <h2 className="mt-4 text-xl font-bold">Acceptable use</h2>
      <p>No cheating our stats (play sessions, reviews, downloads), no abusive content in reviews or reports, no attempts to access the admin area without authorization. Violations lead to account removal.</p>
      <h2 className="mt-4 text-xl font-bold">Advertising</h2>
      <p>Ads, when present, are served by Google AdSense. We never ask you to click ads and never place ads that mimic game controls or download buttons.</p>
    </div>
  );
}
