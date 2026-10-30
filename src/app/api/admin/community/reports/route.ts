import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { q } from '@/lib/db';

export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'admin-required' }, { status: 403 });
  const reports = await q(
    `SELECT r.id, r.reason, r.status, r.created_at, r.post_id, r.comment_id,
            p.body AS post_body, u.username AS reporter, pu.username AS post_author
       FROM gameverse.community_reports r
       LEFT JOIN gameverse.posts p ON p.id = r.post_id
       LEFT JOIN gameverse.users u ON u.id = r.reporter_id
       LEFT JOIN gameverse.users pu ON pu.id = p.user_id
      ORDER BY r.created_at DESC LIMIT 200`);
  return NextResponse.json({ reports });
}
