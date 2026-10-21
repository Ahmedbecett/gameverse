import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Privacy Policy', description: 'How GameVerse handles your data.', alternates: { canonical: '/privacy' }, robots: { index: true, follow: true } };

export default function Privacy() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10" style={{ lineHeight: 1.8 }}>
      <h1 className="text-3xl font-extrabold">Privacy Policy</h1>
      <p className="mut tiny">Last updated: 2026-10-21</p>
      <h2 className="mt-6 text-xl font-bold">What we collect</h2>
      <p>Account data (Gmail address and display name) when you register with our email verification code sent via Brevo; favorites, reviews, play-session records (score and duration) and download-log entries you create; admin verification codes sent by email.</p>
      <h2 className="mt-4 text-xl font-bold">What we do not collect</h2>
      <p>We do not sell data, we do not track you across other sites, and guests can browse all public pages without an account. We run no third-party analytics: our traffic stats are first-party pageview counts (path and approximate country) stored on our own database.</p>
      <h2 className="mt-4 text-xl font-bold">Cookies & consent (EEA/UK)</h2>
      <p>Required cookies keep sessions, language and theme working. If you visit from the European Economic Area or the UK, we ask for your consent before Google AdSense may personalise ads (Google Consent Mode v2): &ldquo;Accept all&rdquo; grants ad cookies, &ldquo;Required only&rdquo; keeps them denied and ads stay non-personalised. Your choice is stored for 180 days and can be changed by clearing the cookie or contacting us.</p>
      <h2 className="mt-4 text-xl font-bold">Storage & security</h2>
      <p>Data is stored in an encrypted-at-rest managed Postgres database; sessions are hashed server-side; secrets never reach the browser. Advertising is served by Google AdSense under its own privacy policy.</p>
      <h2 className="mt-4 text-xl font-bold">Your rights</h2>
      <p>You can delete your favorites, reviews and account at any time from your profile (the delete button removes your row and cascades your data). Contact: ahmedbecetti41@gmail.com.</p>
    </div>
  );
}
