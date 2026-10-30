import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { exec, one } from '@/lib/db';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'admin-required' }, { status: 403 });
  const { id } = await ctx.params;
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'bad-json' }, { status: 400 }); }
  const action = String(body?.action ?? '');
  if (!['reviewed', 'dismissed'].includes(action)) return NextResponse.json({ error: 'bad-action' }, { status: 400 });
  const row = await one(`UPDATE gameverse.community_reports SET status = $1 WHERE id = $2 RETURNING id`, [action, Number(id)]);
  if (!row) return NextResponse.json({ error: 'not-found' }, { status: 404 });
  /* 'reviewed' with removeContent=true soft-deletes the reported post/comment (history preserved). */
  if (action === 'reviewed' && body?.removeContent) {
    const rep = await one<{ post_id: number | null; comment_id: number | null }>(`SELECT post_id, comment_id FROM gameverse.community_reports WHERE id = $1`, [Number(id)]);
    if (rep?.comment_id) await exec(`UPDATE gameverse.post_comments SET deleted_at = now() WHERE id = $1`, [rep.comment_id]);
    else if (rep?.post_id) await exec(`UPDATE gameverse.posts SET deleted_at = now() WHERE id = $1`, [rep.post_id]);
  }
  return NextResponse.json({ ok: true });
}
