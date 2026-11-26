import { q, one } from './db';

export type GameRow = {
  id: number; title: string; slug: string; description: string; long_description: string;
  category_id: number | null; category_name: string | null; category_slug: string | null;
  platforms: string[]; game_type: string; play_kind: string | null; engine: string | null; play_url: string | null;
  download_url: string | null; download_assets: { label: string; url: string; size_bytes?: number }[];
  cover_image: string; developer: string; publisher: string; permission_proof: string; license_type: string; source_note: string; version: string;
  file_size_bytes: number | null; released_at: string | null; requirements: string; instructions: string;
  status: string; link_status: string; link_checked_at: string | null; created_at: string; updated_at: string;
  play_count: string; rating_avg: string | null; rating_count: string | null;
  screenshots: { path: string; credit: string; license: string; source: string }[];
};

const SELECT = `
  SELECT g.*, c.name AS category_name, c.slug AS category_slug,
         COALESCE(ps.play_count, 0)::text AS play_count,
         rv.rating_avg::text AS rating_avg, rv.rating_count::text AS rating_count
    FROM gameverse.games g
    LEFT JOIN gameverse.categories c ON c.id = g.category_id
    LEFT JOIN LATERAL (SELECT count(*) AS play_count FROM gameverse.play_sessions p WHERE p.game_id = g.id) ps ON true
    LEFT JOIN LATERAL (SELECT avg(r.rating) AS rating_avg, count(*) AS rating_count FROM gameverse.reviews r WHERE r.game_id = g.id) rv ON true`;

export type CategoryRow = { id: number; name: string; slug: string; description: string; game_count: string };

/* A category with no published game is an empty page: Google classifies that
   as a soft 404. Only categories with real content are indexable. */
export async function listCategories(): Promise<CategoryRow[]> {
  return q<CategoryRow>(
    `SELECT c.id, c.name, c.slug, c.description, count(g.id)::text AS game_count
       FROM gameverse.categories c
       JOIN gameverse.games g ON g.category_id = c.id AND g.status = 'published'
      GROUP BY c.id, c.name, c.slug, c.description ORDER BY c.name`
  );
}

export async function getCategory(slug: string): Promise<CategoryRow | null> {
  return one<CategoryRow>(
    `SELECT c.id, c.name, c.slug, c.description, count(g.id)::text AS game_count
       FROM gameverse.categories c
       JOIN gameverse.games g ON g.category_id = c.id AND g.status = 'published'
      WHERE c.slug = $1 GROUP BY c.id, c.name, c.slug, c.description HAVING count(g.id) > 0`,
    [slug]
  );
}

export type ListOpts = { q?: string; category?: string; platform?: string; sort?: string; type?: string; original?: boolean; limit?: number; offset?: number };

/* Defensive row normalization: legacy/inserted rows may carry json objects
   where arrays are expected (download_assets '{}') — never crash the UI. */
function normGame(g: GameRow): GameRow {
  if (g && !g.cover_image?.trim()) g.cover_image = '/covers/fallback.svg';
  if (g && !Array.isArray(g.download_assets)) g.download_assets = [];
  if (g && !Array.isArray(g.platforms)) g.platforms = [];
  if (g && !Array.isArray(g.screenshots)) g.screenshots = [];
  return g;
}

export async function listGames(o: ListOpts = {}): Promise<GameRow[]> {
  const where: string[] = [`g.status = 'published'`];
  const params: unknown[] = [];
  if (o.q) { params.push(`%${o.q.toLowerCase()}%`); where.push(`(lower(g.title) LIKE $${params.length} OR lower(g.description) LIKE $${params.length} OR lower(g.developer) LIKE $${params.length})`); }
  if (o.category) { params.push(o.category); where.push(`c.slug = $${params.length}`); }
  if (o.platform) { params.push(o.platform); where.push(`$${params.length} = ANY(g.platforms)`); }
  if (o.type) { params.push(o.type); where.push(`g.game_type = $${params.length}`); }
  if (o.original) where.push(`g.engine IS NOT NULL`);
  const sort = o.sort === 'plays' ? 'play_count::int DESC' : o.sort === 'rating' ? 'rating_avg::float DESC NULLS LAST' : 'g.created_at DESC';
  const limit = Number.isFinite(Number(o.limit)) ? Math.max(1, Math.min(Math.floor(Number(o.limit)), 48)) : 24;
  const offset = Number.isFinite(Number(o.offset)) ? Math.max(0, Math.min(Math.floor(Number(o.offset)), 1000000)) : 0;
  return (await q<GameRow>(`${SELECT} WHERE ${where.join(' AND ')} ORDER BY ${sort}, g.id DESC LIMIT ${limit} OFFSET ${offset}`, params)).map(normGame);
}

export async function getGame(slug: string): Promise<GameRow | null> {
  const g = await one<GameRow>(`${SELECT} WHERE g.slug = $1`, [slug]);
  return g ? normGame(g) : null;
}

export async function relatedGames(g: GameRow, limit = 4): Promise<GameRow[]> {
  return (await q<GameRow>(
    `${SELECT} WHERE g.status='published' AND g.id <> $1 AND (g.category_id = $2 OR $2 IS NULL) ORDER BY play_count::int DESC LIMIT $3`,
    [g.id, g.category_id, limit]
  )).map(normGame);
}

export async function homeStats() {
  return one<{ games: string; sessions: string; downloads: string; users: string }>(
    `SELECT (SELECT count(*) FROM gameverse.games WHERE status='published')::text AS games,
            (SELECT count(*) FROM gameverse.play_sessions)::text AS sessions,
            (SELECT count(*) FROM gameverse.downloads)::text AS downloads,
            (SELECT count(*) FROM gameverse.users)::text AS users`
  );
}

/* Store counters come from the same published rows the shelf renders — no
   hardcoded catalogue numbers and no mock entries. */
export async function storeCounts() {
  return one<{ games: string; playable: string; downloadable: string; android: string; pc: string }>(
    `SELECT count(*)::text AS games,
            count(*) FILTER (WHERE game_type <> 'download')::text AS playable,
            count(*) FILTER (WHERE game_type <> 'play')::text AS downloadable,
            count(*) FILTER (WHERE 'Android' = ANY(platforms))::text AS android,
            count(*) FILTER (WHERE platforms && ARRAY['Windows','macOS','Linux'])::text AS pc
       FROM gameverse.games WHERE status = 'published'`
  );
}
