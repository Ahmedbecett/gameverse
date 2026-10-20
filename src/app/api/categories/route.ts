import { NextResponse } from 'next/server';
import { q } from '@/lib/db';

export async function GET() {
  const categories = await q(`SELECT c.id, c.name, c.slug, c.description, (SELECT count(*) FROM gameverse.games g WHERE g.category_id = c.id AND g.status='published')::int AS game_count FROM gameverse.categories c ORDER BY c.name`);
  return NextResponse.json({ categories }, { headers: { 'Cache-Control': 'public, max-age=120' } });
}
