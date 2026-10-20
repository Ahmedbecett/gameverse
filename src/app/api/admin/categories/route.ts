import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { q, exec, one } from '@/lib/db';
import { adminCategorySchema } from '@/lib/validation';

export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  return NextResponse.json({ categories: await q(`SELECT * FROM gameverse.categories ORDER BY name`) });
}

export async function POST(req: NextRequest) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  const parsed = adminCategorySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
  const exists = await one<{ id: number }>(`SELECT id FROM gameverse.categories WHERE slug = $1`, [parsed.data.slug]);
  if (exists) return NextResponse.json({ error: 'Slug exists.' }, { status: 409 });
  await exec(`INSERT INTO gameverse.categories (name, slug, description) VALUES ($1,$2,$3)`, [parsed.data.name, parsed.data.slug, parsed.data.description ?? '']);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  const id = Number(new URL(req.url).searchParams.get('id'));
  if (!id) return NextResponse.json({ error: 'Invalid id.' }, { status: 400 });
  await exec(`DELETE FROM gameverse.categories WHERE id = $1`, [id]);
  return NextResponse.json({ ok: true });
}
