import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { one } from '@/lib/db';

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'admin-required' }, { status: 403 });
  const { id } = await ctx.params;
  let p: any;
  try { p = await req.json(); } catch { return NextResponse.json({ error: 'bad-json' }, { status: 400 }); }
  const sets: string[] = [];
  const vals: unknown[] = [Number(id)];
  const push = (col: string, v: unknown) => { vals.push(v); sets.push(`${col} = $${vals.length}`); };
  if (p.title != null) push('title', String(p.title).slice(0, 200));
  if (p.description != null) push('description', String(p.description));
  if (p.cover != null) push('cover_image', String(p.cover));
  if (p.priceCents != null) { const n = Number(p.priceCents); if (!Number.isInteger(n) || n < 0) return NextResponse.json({ error: 'bad-price' }, { status: 400 }); push('price_cents', n); }
  if (p.compareAtCents !== undefined) push('compare_at_cents', p.compareAtCents == null || p.compareAtCents === '' ? null : Number(p.compareAtCents));
  if (p.status != null) { if (!['draft', 'published', 'archived'].includes(p.status)) return NextResponse.json({ error: 'bad-status' }, { status: 400 }); push('status', p.status); }
  if (p.i18n != null) push('i18n', JSON.stringify(p.i18n));
  if (!sets.length) return NextResponse.json({ error: 'nothing-to-update' }, { status: 400 });
  sets.push(`updated_at = now()`);
  const row = await one(`UPDATE gameverse.products SET ${sets.join(', ')} WHERE id = $1 RETURNING id, slug, status, price_cents`, vals);
  if (!row) return NextResponse.json({ error: 'not-found' }, { status: 404 });
  return NextResponse.json({ product: row });
}
