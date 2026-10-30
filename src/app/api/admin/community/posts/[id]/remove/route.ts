import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { exec, one } from '@/lib/db';

/* Moderation soft-delete: content hidden, row + history preserved. */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'admin-required' }, { status: 403 });
  const { id } = await ctx.params;
  const row = await one(`UPDATE gameverse.posts SET deleted_at = now() WHERE id = $1 AND deleted_at IS NULL RETURNING id`, [Number(id)]);
  if (!row) return NextResponse.json({ error: 'not-found' }, { status: 404 });
  await exec(`INSERT INTO gameverse.notifications (user_id, kind, body, link)
              SELECT user_id, 'moderation', 'post-removed', '' FROM gameverse.posts WHERE id = $1`, [Number(id)]);
  return NextResponse.json({ ok: true });
}
