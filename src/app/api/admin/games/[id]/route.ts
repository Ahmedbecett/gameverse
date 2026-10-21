import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { one, exec } from '@/lib/db';
import { limits } from '@/lib/rate-limit';
import { adminGamePatchSchema } from '@/lib/validation';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  if (!(await limits.adminWrite(admin.email))) return NextResponse.json({ error: 'Rate limit.' }, { status: 429 });
  const { id } = await params;
  const gameId = Number(id);
  const parsed = adminGamePatchSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid payload.', issues: parsed.error.issues.slice(0, 4) }, { status: 400 });
  const d = parsed.data;
  const sets: string[] = ['updated_at = now()'];
  const vals: unknown[] = [];
  const push = (col: string, v: unknown) => { vals.push(v); sets.push(`${col} = $${vals.length}`); };
  if (d.title !== undefined) push('title', d.title);
  if (d.slug !== undefined) push('slug', d.slug);
  if (d.description !== undefined) push('description', d.description);
  if (d.longDescription !== undefined) push('long_description', d.longDescription);
  if (d.platforms !== undefined) push('platforms', d.platforms);
  if (d.gameType !== undefined) push('game_type', d.gameType);
  if (d.playKind !== undefined) push('play_kind', d.playKind);
  if (d.engine !== undefined) push('engine', d.engine);
  if (d.playUrl !== undefined) push('play_url', d.playUrl);
  if (d.downloadUrl !== undefined) push('download_url', d.downloadUrl);
  if (d.downloadAssets !== undefined) push('download_assets', JSON.stringify(d.downloadAssets));
  if (d.coverImage !== undefined) push('cover_image', d.coverImage);
  if (d.developer !== undefined) push('developer', d.developer);
  if (d.publisher !== undefined) push('publisher', d.publisher);
  if (d.permissionProof !== undefined) push('permission_proof', d.permissionProof);
  if (d.licenseType !== undefined) push('license_type', d.licenseType);
  if (d.sourceNote !== undefined) push('source_note', d.sourceNote);
  if (d.version !== undefined) push('version', d.version);
  if (d.fileSizeBytes !== undefined) push('file_size_bytes', d.fileSizeBytes);
  if (d.releasedAt !== undefined) push('released_at', d.releasedAt || null);
  if (d.requirements !== undefined) push('requirements', d.requirements);
  if (d.instructions !== undefined) push('instructions', d.instructions);
  if (d.status !== undefined) push('status', d.status);
  if (d.categorySlug !== undefined) {
    const cat = await one<{ id: number }>(`SELECT id FROM gameverse.categories WHERE slug = $1`, [d.categorySlug]);
    if (!cat) return NextResponse.json({ error: 'Unknown category.' }, { status: 400 });
    push('category_id', cat.id);
  }
  vals.push(gameId);
  await exec(`UPDATE gameverse.games SET ${sets.join(', ')} WHERE id = $${vals.length}`, vals);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  const { id } = await params;
  await exec(`DELETE FROM gameverse.games WHERE id = $1`, [Number(id)]);
  return NextResponse.json({ ok: true });
}
