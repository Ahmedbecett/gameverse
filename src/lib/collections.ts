import { createHash } from 'node:crypto';
import { q, one } from './db';
import { listGames, type GameRow } from './games';
import type { Lang } from './i18n';

export type CollectionRow = {
  id: number; slug: string; title: string; description: string;
  kind: string; active: boolean; created_at: string; item_count: string;
};

export type CollectionItemRow = {
  item_id: number; position: number; note: string; game: GameRow;
};

const ITEM_SELECT = `
  SELECT ci.id AS item_id, ci.position, ci.note, g.*, c.name AS category_name, c.slug AS category_slug,
         COALESCE(ps.play_count, 0)::text AS play_count,
         rv.rating_avg::text AS rating_avg, rv.rating_count::text AS rating_count
    FROM gameverse.collection_items ci
    JOIN gameverse.games g ON g.id = ci.game_id
    LEFT JOIN gameverse.categories c ON c.id = g.category_id
    LEFT JOIN LATERAL (SELECT count(*) AS play_count FROM gameverse.play_sessions p WHERE p.game_id = g.id) ps ON true
    LEFT JOIN LATERAL (SELECT avg(r.rating) AS rating_avg, count(*) AS rating_count FROM gameverse.reviews r WHERE r.game_id = g.id) rv ON true`;

export async function listCollections(activeOnly = true, lang: Lang = 'en'): Promise<CollectionRow[]> {
  const rows = await q<CollectionRow>(
    `SELECT c.*, count(ci.id)::text AS item_count,
            COALESCE(i.title, c.title) AS title, COALESCE(NULLIF(i.description, ''), c.description) AS description
       FROM gameverse.collections c
       LEFT JOIN gameverse.collection_items ci ON ci.collection_id = c.id
       LEFT JOIN gameverse.collections_i18n i ON i.collection_id = c.id AND i.lang = $1
      WHERE ($2 = false OR c.active)
      GROUP BY c.id, c.slug, c.title, c.description, i.title, i.description
      ORDER BY c.created_at`,
    [lang, activeOnly]
  );
  return rows;
}

export async function getCollection(slug: string, lang: Lang = 'en'): Promise<CollectionRow | null> {
  return one<CollectionRow>(
    `SELECT c.*, count(ci.id)::text AS item_count,
            COALESCE(i.title, c.title) AS title, COALESCE(NULLIF(i.description, ''), c.description) AS description
       FROM gameverse.collections c
       LEFT JOIN gameverse.collection_items ci ON ci.collection_id = c.id
       LEFT JOIN gameverse.collections_i18n i ON i.collection_id = c.id AND i.lang = $2
      WHERE c.slug = $1
      GROUP BY c.id, c.slug, c.title, c.description, i.title, i.description`,
    [slug, lang]
  );
}

export async function collectionItems(collectionId: number): Promise<CollectionItemRow[]> {
  const rows = await q<CollectionItemRow & { id: number }>(`${ITEM_SELECT} WHERE ci.collection_id = $1 AND g.status = 'published' ORDER BY ci.position, ci.id`, [collectionId]);
  return rows.map(({ item_id, position, note, ...g }) => ({ item_id, position, note, game: g as unknown as GameRow }));
}

/* Deterministic Game of the Day: for a UTC date, the published playable game whose
   md5(slug|date) is smallest wins. Stable across catalog growth (adding a game can
   only win a day if its hash beats the incumbent for that exact date). */
export function utcDayStr(d: Date = new Date()): string {
  return d.toISOString().slice(0, 10);
}

export async function gameOfDay(dateStr: string): Promise<GameRow | null> {
  const games = await listGames({ type: 'play', limit: 48 });
  if (!games.length) return null;
  const scored = games.map((g) => ({
    g,
    h: createHash('md5').update(`${g.slug}|${dateStr}`).digest('hex')
  }));
  scored.sort((a, b) => (a.h < b.h ? -1 : a.h > b.h ? 1 : a.g.slug.localeCompare(b.g.slug)));
  return scored[0].g;
}

/* Whole hours+minutes until the next UTC midnight (when the pick rotates). */
export function untilNextUtcDay(from: Date = new Date()): string {
  const next = new Date(Math.floor(from.getTime() / 86400000) * 86400000 + 86400000);
  const mins = Math.max(0, Math.round((next.getTime() - from.getTime()) / 60000));
  const h = Math.floor(mins / 60), m = mins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}
