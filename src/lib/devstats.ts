/* G4 — developer stats + promotional assets. Assets live in DB bytes (serverless-safe).
   Uploads are validated server-side: mime whitelist + magic bytes + 2 MB cap. */
import { q, one, exec } from './db';

export async function studioStats(studioId: number) {
  const subs = await q<{ status: string; n: number }>(
    `SELECT status, count(*)::int AS n FROM gameverse.dev_submissions WHERE studio_id = $1 GROUP BY status`, [studioId]);
  const plays = await one<{ n: number }>(
    `SELECT count(*)::int AS n FROM gameverse.play_sessions ps
       JOIN gameverse.dev_submissions s ON s.published_game_id = ps.game_id
      WHERE s.studio_id = $1`, [studioId]);
  const events = await one<{ n: number }>(
    `SELECT count(*)::int AS n FROM gameverse.dev_submission_events e
       JOIN gameverse.dev_submissions s ON s.id = e.submission_id WHERE s.studio_id = $1`, [studioId]);
  const totals = await one<{ total: number; published: number }>(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE status = 'published')::int AS published
       FROM gameverse.dev_submissions WHERE studio_id = $1`, [studioId]);
  const builds = await one<{ n: number }>(
    `SELECT count(*)::int AS n FROM gameverse.dev_build_files b JOIN gameverse.dev_submissions s ON s.id = b.submission_id WHERE s.studio_id = $1`, [studioId]);
  return {
    byStatus: Object.fromEntries(subs.map((s) => [s.status, s.n])),
    plays: plays?.n ?? 0, events: events?.n ?? 0,
    submissionsTotal: totals?.total ?? 0, publishedGames: totals?.published ?? 0, totalBuilds: builds?.n ?? 0
  };
}

const MAGIC: Record<string, (b: Buffer) => boolean> = {
  'image/png': (b) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  'image/jpeg': (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/webp': (b) => b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP'
};

export async function saveDevAsset(submissionId: number, kind: string, mime: string, base64: string): Promise<{ id: number }> {
  if (!['cover', 'screenshot', 'logo'].includes(kind)) throw new Error('bad-kind');
  if (!MAGIC[mime as keyof typeof MAGIC]) throw new Error('bad-mime');
  const buf = Buffer.from(base64, 'base64');
  if (!buf.length || buf.length > 2_097_152) throw new Error('bad-size');
  if (!MAGIC[mime as keyof typeof MAGIC](buf)) throw new Error('magic-mismatch');
  const row = await one<{ id: number }>(
    `INSERT INTO gameverse.dev_assets (submission_id, kind, mime, size, data) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [submissionId, kind, mime, buf.length, buf]);
  return row!;
}

export async function listDevAssets(submissionId: number) {
  return q<{ id: number; kind: string; mime: string; size: number; created_at: string }>(
    `SELECT id, kind, mime, size, created_at FROM gameverse.dev_assets WHERE submission_id = $1 ORDER BY created_at`, [submissionId]);
}

export async function getDevAsset(id: number) {
  return one<{ id: number; mime: string; data: Buffer; submission_id: number }>(
    `SELECT id, mime, data, submission_id FROM gameverse.dev_assets WHERE id = $1`, [id]);
}

/* G5 — news CMS helpers (admin writes, public reads). */
export type NewsRow = {
  id: number; title_en: string; title_ar: string; title_fr: string;
  body_en: string; body_ar: string; body_fr: string; kind: string; slug: string | null;
  created_at: string; updated_at: string | null;
};

export async function listNews(limit = 50): Promise<NewsRow[]> {
  return q<NewsRow>(`SELECT * FROM gameverse.news ORDER BY created_at DESC LIMIT $1`, [limit]);
}

export async function getNewsBySlug(slug: string): Promise<NewsRow | null> {
  return one<NewsRow>(`SELECT * FROM gameverse.news WHERE slug = $1`, [slug]);
}

const NEED = ['title_en', 'title_ar', 'title_fr', 'body_en', 'body_ar', 'body_fr'];
export function validateNewsPayload(p: any): string | null {
  for (const k of NEED) if (typeof p?.[k] !== 'string' || !p[k].trim()) return `missing:${k}`;
  if (p.kind && !['news', 'review', 'guide'].includes(p.kind)) return 'bad-kind';
  return null;
}

export async function createNews(p: any): Promise<NewsRow> {
  const slug = String(p.slug ?? '').trim() || `article-${Date.now().toString(36)}`;
  return (await one<NewsRow>(
    `INSERT INTO gameverse.news (title_en, title_ar, title_fr, body_en, body_ar, body_fr, kind, slug, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8, now()) RETURNING *`,
    [p.title_en, p.title_ar, p.title_fr, p.body_en, p.body_ar, p.body_fr, p.kind ?? 'news', slug]))!;
}

export async function updateNews(id: number, p: any): Promise<NewsRow | null> {
  return one<NewsRow>(
    `UPDATE gameverse.news SET title_en=$2, title_ar=$3, title_fr=$4, body_en=$5, body_ar=$6, body_fr=$7,
            kind=$8, slug=COALESCE(NULLIF($9,''), slug), updated_at=now()
      WHERE id=$1 RETURNING *`,
    [id, p.title_en, p.title_ar, p.title_fr, p.body_en, p.body_ar, p.body_fr, p.kind ?? 'news', String(p.slug ?? '')]);
}

export async function deleteNews(id: number): Promise<void> {
  await exec(`DELETE FROM gameverse.news WHERE id = $1`, [id]);
}
