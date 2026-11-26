import { one, q, exec } from './db';
import { currentUser, type SessionUser } from './auth';

/* Developer-portal data helpers shared by the /dev APIs and the admin review API. */

export type Studio = {
  id: number; user_id: string; studio_name: string; contact_email: string;
  website: string; bio: string; ad_prefs: string; monetization: string;
};

export type Submission = {
  id: number; studio_id: number; title: string; description: string; instructions: string;
  category_id: number | null; category_name?: string | null; devices: string[]; ownership: string;
  play_url: string; build_entry: string; build_size: number; build_files: number; version: number;
  status: string; security_report: Record<string, unknown>; review_notes: string;
  reviewed_at: string | null; reviewed_by: string | null; published_game_id: number | null;
  published_slug?: string | null; studio_name?: string; studio_email?: string;
  created_at: string; updated_at: string;
};

export const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'game';

export async function getStudioForUser(userId: string): Promise<Studio | null> {
  return one<Studio>(`SELECT * FROM gameverse.dev_studios WHERE user_id = $1`, [userId]);
}

export async function requireStudio(): Promise<{ user: SessionUser; studio: Studio } | { error: string; status: number }> {
  const user = await currentUser();
  if (!user) return { error: 'Sign in required.', status: 401 };
  const studio = await getStudioForUser(user.id);
  if (!studio) return { error: 'Create your studio profile first.', status: 409 };
  return { user, studio };
}

const SUB_SELECT = `
  SELECT s.*, c.name AS category_name, st.studio_name, st.contact_email AS studio_email,
         g.slug AS published_slug
    FROM gameverse.dev_submissions s
    LEFT JOIN gameverse.categories c ON c.id = s.category_id
    JOIN gameverse.dev_studios st ON st.id = s.studio_id
    LEFT JOIN gameverse.games g ON g.id = s.published_game_id`;

export async function getSubmission(id: number): Promise<Submission | null> {
  return one<Submission>(`${SUB_SELECT} WHERE s.id = $1`, [id]);
}

export async function listStudioSubmissions(studioId: number): Promise<Submission[]> {
  return q<Submission>(`${SUB_SELECT} WHERE s.studio_id = $1 ORDER BY s.updated_at DESC`, [studioId]);
}

export async function logSubmissionEvent(submissionId: number, actor: string, action: string, note = ''): Promise<void> {
  await exec(
    `INSERT INTO gameverse.dev_submission_events (submission_id, actor, action, note) VALUES ($1, $2, $3, $4)`,
    [submissionId, actor, action, note]
  );
}

export async function submissionEvents(submissionId: number) {
  return q<{ actor: string; action: string; note: string; created_at: string }>(
    `SELECT actor, action, note, created_at FROM gameverse.dev_submission_events WHERE submission_id = $1 ORDER BY id ASC`,
    [submissionId]
  );
}

export const COVER_PATH = '__gv__/cover';

/* Publishing a submission creates a REAL catalog row: an externally-sandboxed
   play game whose iframe source is our own hardened build-serving route. */
export async function publishSubmission(s: Submission, adminEmail: string): Promise<number> {
  if (s.published_game_id) {
    await exec(`UPDATE gameverse.games SET status = 'published', updated_at = now() WHERE id = $1`, [s.published_game_id]);
    await exec(`UPDATE gameverse.dev_submissions SET status = 'published', reviewed_at = now(), reviewed_by = $2, updated_at = now() WHERE id = $1`, [s.id, adminEmail]);
    return s.published_game_id;
  }
  const hasCover = await one<{ n: string }>(
    `SELECT count(*)::text AS n FROM gameverse.dev_build_files WHERE submission_id = $1 AND path LIKE $2`,
    [s.id, `${COVER_PATH}%`]
  );
  const base = slugify(s.title);
  let slug = base;
  for (let i = 2; await one(`SELECT id FROM gameverse.games WHERE slug = $1`, [slug]); i++) slug = `${base}-${i}`;
  const platforms = s.devices.includes('mobile') && s.devices.includes('desktop')
    ? ['Web', 'Mobile Web']
    : s.devices.includes('mobile') ? ['Mobile Web'] : ['Web'];
  const playUrl = s.build_entry ? `/api/dev-build/${s.id}/${s.build_entry}` : s.play_url;
  if (!playUrl) throw new Error('Nothing to publish: no uploaded build and no playable URL.');
  const game = await one<{ id: number }>(
    `INSERT INTO gameverse.games
       (title, slug, description, long_description, category_id, platforms, game_type, play_kind, engine, play_url,
        cover_image, developer, publisher, permission_proof, license_type, source_note, version,
        requirements, instructions, status, link_status, link_checked_at)
     VALUES ($1,$2,$3,$4,$5,$6,'play','external',NULL,$7,$8,$9,$9,$10,$11,$12,$13,
             'Runs sandboxed in your browser — no download needed.', $14, 'published', 'ok', now())
     RETURNING id`,
    [
      s.title.slice(0, 120), slug, s.description.slice(0, 500), s.description,
      s.category_id, platforms, playUrl,
      Number(hasCover?.n ?? 0) > 0 ? `/api/dev-build/${s.id}/${COVER_PATH}.png` : '',
      s.studio_name ?? 'Independent developer',
      `Developer declaration: ${(s.ownership || 'rights declared by studio').slice(0, 400)}`,
      'Developer submission — distribution rights declared by the studio, verified by GameVerse admin before publishing.',
      `Developer portal submission #${s.id} (v${s.version}) approved by ${adminEmail}.`,
      String(s.version), (s.instructions || 'See the game page for controls.').slice(0, 1000)
    ]
  );
  await exec(
    `UPDATE gameverse.dev_submissions SET status = 'published', published_game_id = $1, reviewed_at = now(), reviewed_by = $2, updated_at = now() WHERE id = $3`,
    [game!.id, adminEmail, s.id]
  );
  return game!.id;
}
