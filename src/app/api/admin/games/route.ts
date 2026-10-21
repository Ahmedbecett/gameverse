import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { one, exec, q } from '@/lib/db';
import { limits } from '@/lib/rate-limit';
import { adminGameSchema } from '@/lib/validation';

async function resolveCategory(slug: string): Promise<number | null> {
  const row = await one<{ id: number }>(`SELECT id FROM gameverse.categories WHERE slug = $1`, [slug]);
  return row?.id ?? null;
}

export async function POST(req: NextRequest) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  if (!(await limits.adminWrite(admin.email))) return NextResponse.json({ error: 'Rate limit.' }, { status: 429 });
  const parsed = adminGameSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid payload.', issues: parsed.error.issues.slice(0, 4) }, { status: 400 });
  const d = parsed.data;
  if (d.gameType !== 'download' && d.playKind !== 'original' && d.playKind !== 'external') {
    return NextResponse.json({ error: 'Playable games need playKind original or external.' }, { status: 400 });
  }
  if (d.playKind === 'external' && !d.playUrl) return NextResponse.json({ error: 'External play needs playUrl.' }, { status: 400 });
  const categoryId = await resolveCategory(d.categorySlug);
  if (!categoryId) return NextResponse.json({ error: 'Unknown category.' }, { status: 400 });
  const exists = await one<{ id: number }>(`SELECT id FROM gameverse.games WHERE slug = $1`, [d.slug]);
  if (exists) return NextResponse.json({ error: 'Slug already exists.' }, { status: 409 });
  const row = await one<{ id: number }>(
    `INSERT INTO gameverse.games
      (title, slug, description, long_description, category_id, platforms, game_type, play_kind, engine, play_url,
       download_url, download_assets, cover_image, developer, publisher, permission_proof, license_type, source_note,
       version, file_size_bytes, released_at, requirements, instructions, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24) RETURNING id`,
    [
      d.title, d.slug, d.description, d.longDescription ?? '', categoryId, d.platforms, d.gameType, d.playKind ?? null,
      d.engine ?? null, d.playUrl ?? null, d.downloadUrl ?? null, JSON.stringify(d.downloadAssets ?? []),
      d.coverImage ?? '/covers/generic.svg', d.developer ?? '', d.publisher ?? '', d.permissionProof ?? '',
      d.licenseType ?? '', d.sourceNote ?? '', d.version ?? '', d.fileSizeBytes ?? null, d.releasedAt || null,
      d.requirements ?? '', d.instructions ?? '', d.status
    ]
  );
  return NextResponse.json({ ok: true, id: row?.id });
}

export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  const rows = await q(`SELECT id, title, slug, status, game_type, link_status, created_at FROM gameverse.games ORDER BY created_at DESC`);
  return NextResponse.json({ games: rows });
}
