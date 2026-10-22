import { exec, one, q } from './db';

/* Real achievements only — every badge is derived from recorded user actions
   (play sessions, reviews, favorites). Nothing is granted speculatively. */

export type Awarded = { key: string; icon: string; name: string; name_ar: string };

export async function award(userId: string, key: string): Promise<Awarded | null> {
  const r = await one<{ key: string; icon: string; name: string; name_ar: string }>(
    `INSERT INTO gameverse.user_achievements (user_id, achievement_id)
     SELECT $1, a.id FROM gameverse.achievements a WHERE a.key = $2
     ON CONFLICT DO NOTHING
     RETURNING (SELECT a2.key FROM gameverse.achievements a2 WHERE a2.id = user_achievements.achievement_id),
               (SELECT a2.icon FROM gameverse.achievements a2 WHERE a2.id = user_achievements.achievement_id),
               (SELECT a2.name FROM gameverse.achievements a2 WHERE a2.id = user_achievements.achievement_id),
               (SELECT a2.name_ar FROM gameverse.achievements a2 WHERE a2.id = user_achievements.achievement_id)`,
    [userId, key]
  ).catch(() => null);
  return r ?? null;
}

export async function evaluateAfterPlay(userId: string, score: number | null): Promise<Awarded[]> {
  const stats = await one<{ sessions: string; distinct_games: string; originals: string; minutes_raw: string }>(
    `SELECT count(*)::text AS sessions, count(DISTINCT ps.game_id)::text AS distinct_games,
            count(DISTINCT ps.game_id) FILTER (WHERE g.play_kind = 'original')::text AS originals,
            COALESCE(sum(ps.duration_sec), 0)::text AS minutes_raw
       FROM gameverse.play_sessions ps JOIN gameverse.games g ON g.id = ps.game_id
      WHERE ps.user_id = $1`,
    [userId]
  );
  if (!stats) return [];
  const minutes = Math.floor(Number(stats.minutes_raw) / 60);
  const got: Awarded[] = [];
  const tryAward = async (k: string, cond: boolean) => { if (cond) { const a = await award(userId, k); if (a) got.push(a); } };
  await tryAward('first-play', true);
  await tryAward('explorer', Number(stats.distinct_games) >= 5);
  await tryAward('veteran', Number(stats.sessions) >= 25);
  await tryAward('scorer-1k', (score ?? 0) >= 1000);
  await tryAward('scorer-5k', (score ?? 0) >= 5000);
  await tryAward('original-fan', Number(stats.originals) >= 5);
  await tryAward('marathoner', minutes >= 60);
  return got;
}

export async function evaluateAfterFavorite(userId: string): Promise<void> {
  const n = await one<{ n: string }>(`SELECT count(*)::text AS n FROM gameverse.favorites WHERE user_id = $1`, [userId]);
  if (n && Number(n.n) >= 5) await award(userId, 'collector');
}

export async function userAchievements(userId: string) {
  return q<{ key: string; name: string; name_ar: string; description: string; description_ar: string; icon: string; awarded_at: string }>(
    `SELECT a.key, a.name, a.name_ar, a.description, a.description_ar, a.icon, ua.awarded_at
       FROM gameverse.user_achievements ua JOIN gameverse.achievements a ON a.id = ua.achievement_id
      WHERE ua.user_id = $1 ORDER BY ua.awarded_at ASC`,
    [userId]
  );
}

export async function logSystemEvent(kind: string, detail: Record<string, unknown>): Promise<void> {
  await exec(`INSERT INTO gameverse.system_events (kind, detail) VALUES ($1, $2)`, [kind, JSON.stringify(detail)]).catch(() => undefined);
}
