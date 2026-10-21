import { notFound } from 'next/navigation';
import { currentAdmin } from '@/lib/auth';
import { one, q } from '@/lib/db';
import GameForm from '../GameForm';

export const dynamic = 'force-dynamic';

export default async function EditGamePage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await currentAdmin();
  if (!admin) return null;
  const { id } = await params;
  const g = await one<Record<string, any>>(`SELECT * FROM gameverse.games WHERE id = $1`, [Number(id)]);
  if (!g) notFound();
  const categories = await q<{ name: string; slug: string }>(`SELECT name, slug FROM gameverse.categories ORDER BY name`);
  const initial = {
    id: g.id, title: g.title, slug: g.slug, description: g.description, longDescription: g.long_description,
    categorySlug: categories.find((c) => c.slug === g.category_slug)?.slug ?? g.category_slug ?? '',
    platforms: (g.platforms ?? []).join(', '), gameType: g.game_type, playKind: g.play_kind, engine: g.engine ?? '',
    playUrl: g.play_url ?? '', downloadUrl: g.download_url ?? '',
    downloadAssetsText: (Array.isArray(g.download_assets) ? g.download_assets : []).map((a: { label: string; url: string; size_bytes?: number }) => `${a.label}|${a.url}|${a.size_bytes ?? ''}`).join('\n'),
    coverImage: g.cover_image, developer: g.developer, publisher: g.publisher ?? '', permissionProof: g.permission_proof ?? '', licenseType: g.license_type, sourceNote: g.source_note,
    version: g.version, requirements: g.requirements, instructions: g.instructions, status: g.status
  };
  return (
    <div>
      <h2 className="mb-4 text-lg font-bold">Edit: {g.title}</h2>
      <GameForm mode="edit" initial={initial} categories={categories} />
    </div>
  );
}
