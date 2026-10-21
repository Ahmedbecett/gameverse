import { exec, one, q } from './db';

/* Real achievements only — every badge is derived from recorded user actions
   (play sessions, reviews, favorites). Nothing is granted speculatively. */

export async function award(userId: string, key: string): Promise<boolean> {
  const r = await one<{ id: number }>(
    `INSERT INTO gameverse.user_achievements (user_id, achievement_id)
     SELECT $1, a.id FROM gameverse.achievements a WHERE a.key = $2
     ON CONFLICT DO NOTHING RETURNING achievement_id`,
    [userId, key]
  ).catch(() => null);
  return Boolean(r);
}

export async function evaluateAfterPlay(userId: string, score: number | null): Promise<void> {
  const stats = await one<{ sessions: string; distinct_games: string }>(
    `SELECT count(*)::text AS sessions, count(DISTINCT game_id)::text AS distinct_games
       FROM gameverse.play_sessions WHERE user_id = $1`,
    [userId]
  );
  if (!stats) return;
  await award(userId, 'first-play');
  if (Number(stats.distinct_games) >= 5) await award(userId, 'explorer');
  if (Number(stats.sessions) >= 25) await award(userId, 'veteran');
  if ((score ?? 0) >= 1000) await award(userId, 'scorer-1k');
  if ((score ?? 0) >= 5000) await award(userId, 'scorer-5k');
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
