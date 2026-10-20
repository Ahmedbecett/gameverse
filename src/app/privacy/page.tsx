import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Privacy Policy', description: 'How GameVerse handles your data.', alternates: { canonical: '/privacy' }, robots: { index: true, follow: true } };

export default function Privacy() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10" style={{ lineHeight: 1.8 }}>
      <h1 className="text-3xl font-extrabold">Privacy Policy</h1>
      <p className="mut tiny">Last updated: 2026-10-20</p>
      <h2 className="mt-6 text-xl font-bold">What we collect</h2>
      <p>Account data (email, display name, avatar) when you sign in with Google; favorites, reviews, play-session records (score and duration) and download-log entries you create; admin verification codes sent by email.</p>
      <h2 className="mt-4 text-xl font-bold">What we do not collect</h2>
      <p>We do not sell data, we do not track you across other sites, and guests can play all public games without an account.</p>
      <h2 className="mt-4 text-xl font-bold">Storage & security</h2>
      <p>Data is stored in an encrypted-at-rest managed Postgres database; sessions are hashed server-side; secrets never reach the browser. Advertising, once approved by Google, is served by Google AdSense under its own privacy policy.</p>
      <h2 className="mt-4 text-xl font-bold">Your rights</h2>
      <p>You can delete your favorites, reviews and account at any time from your profile (the delete button removes your row and cascades your data). Contact: ahmedbecetti41@gmail.com.</p>
    </div>
  );
}
