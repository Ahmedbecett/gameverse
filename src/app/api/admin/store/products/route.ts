import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { q, one } from '@/lib/db';

export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'admin-required' }, { status: 403 });
  const products = await q(`SELECT id, slug, kind, title, price_cents, compare_at_cents, currency, status, created_at FROM gameverse.products ORDER BY created_at DESC`);
  return NextResponse.json({ products });
}

export async function POST(req: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'admin-required' }, { status: 403 });
  let p: any;
  try { p = await req.json(); } catch { return NextResponse.json({ error: 'bad-json' }, { status: 400 }); }
  const title = String(p?.title ?? '').trim();
  const slug = String(p?.slug ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const price = Number(p?.priceCents);
  if (!title || !slug || !Number.isInteger(price) || price < 0) return NextResponse.json({ error: 'bad-payload' }, { status: 400 });
  const compare = p?.compareAtCents == null || p?.compareAtCents === '' ? null : Number(p.compareAtCents);
  if (compare != null && (!Number.isInteger(compare) || compare < price)) return NextResponse.json({ error: 'bad-compare' }, { status: 400 });
  const kind = ['game', 'dlc', 'bundle', 'season_pass', 'cosmetic'].includes(p?.kind) ? p.kind : 'game';
  const status = ['draft', 'published', 'archived'].includes(p?.status) ? p.status : 'draft';
  const row = await one(
    `INSERT INTO gameverse.products (slug, kind, title, description, i18n, cover_image, price_cents, compare_at_cents, delivery, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id, slug`,
    [slug, kind, title, String(p?.description ?? ''), JSON.stringify(p?.i18n ?? {}), String(p?.cover ?? ''), price, compare,
     ['library', 'download_key', 'external_code'].includes(p?.delivery) ? p.delivery : 'library', status]);
  return NextResponse.json({ product: row }, { status: 201 });
}
