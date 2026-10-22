import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { q, exec, one } from '@/lib/db';
import { limits } from '@/lib/rate-limit';
import { z } from 'zod';

/* Owner-only curation API (R116): add/remove games in a collection, reorder is by
   position on insert, and toggle a collection's visibility. Every write is audited
   by the admin rate-limit key; nothing here touches visitor data. */
const schema = z.object({
  action: z.enum(['add', 'remove', 'toggle']),
  collectionSlug: z.string().trim().min(1).max(80),
  gameSlug: z.string().trim().min(1).max(80).optional(),
  note: z.string().trim().max(240).optional().or(z.literal(''))
});

export async function POST(req: NextRequest) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  if (!(await limits.adminWrite(admin.email))) return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
  const { action, collectionSlug, gameSlug, note } = parsed.data;
  const coll = await one<{ id: number; active: boolean }>(`SELECT id, active FROM gameverse.collections WHERE slug = $1`, [collectionSlug]);
  if (!coll) return NextResponse.json({ error: 'Collection not found.' }, { status: 404 });

  if (action === 'toggle') {
    await exec(`UPDATE gameverse.collections SET active = NOT active WHERE id = $1`, [coll.id]);
    return NextResponse.json({ ok: true, action, collectionSlug });
  }
  if (!gameSlug) return NextResponse.json({ error: 'gameSlug required.' }, { status: 400 });
  const game = await one<{ id: number }>(`SELECT id FROM gameverse.games WHERE slug = $1 AND status = 'published'`, [gameSlug]);
  if (!game) return NextResponse.json({ error: 'Game not found.' }, { status: 404 });

  if (action === 'add') {
    const pos = await one<{ m: string | null }>(`SELECT max(position)::text AS m FROM gameverse.collection_items WHERE collection_id = $1`, [coll.id]);
    await exec(
      `INSERT INTO gameverse.collection_items (collection_id, game_id, position, note)
       VALUES ($1, $2, COALESCE($3, 0)::int + 1, $4) ON CONFLICT (collection_id, game_id) DO NOTHING`,
      [coll.id, game.id, pos?.m ?? '0', note ?? '']
    );
    return NextResponse.json({ ok: true, action, collectionSlug, gameSlug });
  }
  await exec(`DELETE FROM gameverse.collection_items WHERE collection_id = $1 AND game_id = $2`, [coll.id, game.id]);
  return NextResponse.json({ ok: true, action, collectionSlug, gameSlug });
}

export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  const rows = await q(
    `SELECT c.id, c.slug, c.title, c.active, ci.position, ci.note, g.slug AS game_slug, g.title AS game_title
       FROM gameverse.collections c
       LEFT JOIN gameverse.collection_items ci ON ci.collection_id = c.id
       LEFT JOIN gameverse.games g ON g.id = ci.game_id
      ORDER BY c.created_at, ci.position`
  );
  return NextResponse.json({ collections: rows });
}
