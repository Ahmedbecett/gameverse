import type { Metadata } from 'next';
import { currentAdmin } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { q } from '@/lib/db';
import CommunityModerationPanel from '@/components/admin/CommunityModerationPanel';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin — Community', robots: { index: false, follow: false } };

export default async function AdminCommunityPage() {
  const admin = await currentAdmin();
  if (!admin) redirect('/admin');
  const reports = await q<{ id: number; reason: string; status: string; created_at: string; post_id: number | null; post_body: string | null; reporter: string }>(
    `SELECT r.id, r.reason, r.status, r.created_at, r.post_id, p.body AS post_body, u.username AS reporter
       FROM gameverse.community_reports r LEFT JOIN gameverse.posts p ON p.id = r.post_id
       LEFT JOIN gameverse.users u ON u.id = r.reporter_id ORDER BY r.created_at DESC LIMIT 200`);
  const posts = await q<{ id: number; body: string; created_at: string; username: string }>(
    `SELECT p.id, p.body, p.created_at, u.username FROM gameverse.posts p JOIN gameverse.users u ON u.id = p.user_id
      WHERE p.deleted_at IS NULL ORDER BY p.created_at DESC LIMIT 100`);
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-extrabold">Community moderation</h1>
      <CommunityModerationPanel reports={reports} posts={posts} />
    </div>
  );
}
