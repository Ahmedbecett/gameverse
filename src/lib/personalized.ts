import { one, q } from './db';
import type { GameRow } from './games';

/**
 * Personal discovery is intentionally explainable and based only on recorded
 * GameVerse activity: play sessions, favorites and the player's own reviews.
 * No third-party tracking or inferred demographics are involved.
 */
export type PersonalStats = {
  sessions: string;
  games: string;
  seconds: string;
  best_score: string;
  favorites: string;
  reviews: string;
  downloads: string;
};

export type ContinueGame = GameRow & {
  last_played_at: string;
  best_score: number | null;
  user_sessions: string;
  total_seconds: string;
};

export type BacklogGame = GameRow & { favorited_at: string };

export type RecommendedGame = GameRow & {
  affinity: string;
  recommendation_score: string;
};

export type CategoryAffinity = {
  name: string;
  slug: string;
  games: string;
  weight: string;
};

export type PersonalizedData = {
  stats: PersonalStats;
  continuePlaying: ContinueGame[];
  recommendations: RecommendedGame[];
  backlog: BacklogGame[];
  topCategories: CategoryAffinity[];
  hasSignals: boolean;
};

const EMPTY_STATS: PersonalStats = {
  sessions: '0', games: '0', seconds: '0', best_score: '0',
  favorites: '0', reviews: '0', downloads: '0'
};

const GAME_FROM = `
  FROM gameverse.games g
  LEFT JOIN gameverse.categories c ON c.id = g.category_id
  LEFT JOIN LATERAL (
    SELECT count(*) AS play_count FROM gameverse.play_sessions p WHERE p.game_id = g.id
  ) ps ON true
  LEFT JOIN LATERAL (
    SELECT avg(r.rating) AS rating_avg, count(*) AS rating_count
      FROM gameverse.reviews r WHERE r.game_id = g.id
  ) rv ON true`;

const GAME_SELECT = `
  SELECT g.*, c.name AS category_name, c.slug AS category_slug,
         COALESCE(ps.play_count, 0)::text AS play_count,
         rv.rating_avg::text AS rating_avg, rv.rating_count::text AS rating_count`;

async function personalStats(userId: string): Promise<PersonalStats> {
  return (await one<PersonalStats>(
    `SELECT
       (SELECT count(*)::text FROM gameverse.play_sessions WHERE user_id = $1) AS sessions,
       (SELECT count(DISTINCT game_id)::text FROM gameverse.play_sessions WHERE user_id = $1) AS games,
       (SELECT COALESCE(sum(duration_sec), 0)::text FROM gameverse.play_sessions WHERE user_id = $1) AS seconds,
       (SELECT COALESCE(max(score), 0)::text FROM gameverse.play_sessions WHERE user_id = $1) AS best_score,
       (SELECT count(*)::text FROM gameverse.favorites WHERE user_id = $1) AS favorites,
       (SELECT count(*)::text FROM gameverse.reviews WHERE user_id = $1) AS reviews,
       (SELECT count(*)::text FROM gameverse.downloads WHERE user_id = $1) AS downloads`,
    [userId]
  )) ?? EMPTY_STATS;
}

async function continuePlaying(userId: string, limit: number): Promise<ContinueGame[]> {
  return q<ContinueGame>(
    `WITH mine AS (
       SELECT game_id,
              max(started_at) AS last_played_at,
              max(score) AS best_score,
              count(*)::text AS user_sessions,
              COALESCE(sum(duration_sec), 0)::text AS total_seconds
         FROM gameverse.play_sessions
        WHERE user_id = $1
        GROUP BY game_id
     )
     ${GAME_SELECT},
            mine.last_played_at, mine.best_score, mine.user_sessions, mine.total_seconds
     ${GAME_FROM}
     JOIN mine ON mine.game_id = g.id
     WHERE g.status = 'published' AND g.game_type <> 'download'
     ORDER BY mine.last_played_at DESC
     LIMIT $2`,
    [userId, limit]
  );
}

async function backlog(userId: string, limit: number): Promise<BacklogGame[]> {
  return q<BacklogGame>(
    `${GAME_SELECT}, f.created_at AS favorited_at
     ${GAME_FROM}
     JOIN gameverse.favorites f ON f.game_id = g.id AND f.user_id = $1
     WHERE g.status = 'published'
       AND NOT EXISTS (
         SELECT 1 FROM gameverse.play_sessions p
          WHERE p.user_id = $1 AND p.game_id = g.id
       )
     ORDER BY f.created_at DESC
     LIMIT $2`,
    [userId, limit]
  );
}

const SIGNALS_CTE = `
  signals AS (
    SELECT g2.category_id, sum(s.weight)::float AS weight, count(DISTINCT s.game_id)::text AS games
      FROM (
        SELECT game_id, (2 + least(count(*)::float, 10) * 0.35) AS weight
          FROM gameverse.play_sessions WHERE user_id = $1 GROUP BY game_id
        UNION ALL
        SELECT game_id, 3::float FROM gameverse.favorites WHERE user_id = $1
        UNION ALL
        SELECT game_id,
               CASE WHEN rating >= 4 THEN 2::float WHEN rating <= 2 THEN -2::float ELSE 0.5::float END
          FROM gameverse.reviews WHERE user_id = $1
      ) s
      JOIN gameverse.games g2 ON g2.id = s.game_id
     WHERE g2.category_id IS NOT NULL
     GROUP BY g2.category_id
  )`;

async function recommendations(userId: string, limit: number): Promise<RecommendedGame[]> {
  return q<RecommendedGame>(
    `WITH ${SIGNALS_CTE},
     seen AS (
       SELECT game_id FROM gameverse.play_sessions WHERE user_id = $1
       UNION
       SELECT game_id FROM gameverse.favorites WHERE user_id = $1
     )
     ${GAME_SELECT},
            COALESCE(sig.weight, 0)::text AS affinity,
            (
              COALESCE(sig.weight, 0) * 10
              + ln(1 + COALESCE(ps.play_count, 0)::float) * 2.2
              + COALESCE(rv.rating_avg, 3)::float * 1.4
              + CASE WHEN g.engine IS NOT NULL THEN 1.25 ELSE 0 END
              + CASE WHEN g.created_at > now() - interval '180 days' THEN 0.75 ELSE 0 END
            )::text AS recommendation_score
     ${GAME_FROM}
     LEFT JOIN signals sig ON sig.category_id = g.category_id
     WHERE g.status = 'published'
       AND NOT EXISTS (SELECT 1 FROM seen WHERE seen.game_id = g.id)
     ORDER BY (
              COALESCE(sig.weight, 0) * 10
              + ln(1 + COALESCE(ps.play_count, 0)::float) * 2.2
              + COALESCE(rv.rating_avg, 3)::float * 1.4
              + CASE WHEN g.engine IS NOT NULL THEN 1.25 ELSE 0 END
              + CASE WHEN g.created_at > now() - interval '180 days' THEN 0.75 ELSE 0 END
            ) DESC, ps.play_count DESC, g.created_at DESC
     LIMIT $2`,
    [userId, limit]
  );
}

async function topCategories(userId: string): Promise<CategoryAffinity[]> {
  return q<CategoryAffinity>(
    `WITH ${SIGNALS_CTE}
     SELECT c.name, c.slug, sig.games, sig.weight::text AS weight
       FROM signals sig
       JOIN gameverse.categories c ON c.id = sig.category_id
      WHERE sig.weight > 0
      ORDER BY sig.weight DESC, c.name
      LIMIT 3`,
    [userId]
  );
}

export async function personalizedHome(userId: string): Promise<PersonalizedData> {
  const [stats, cont, recs, waiting, categories] = await Promise.all([
    personalStats(userId),
    continuePlaying(userId, 8),
    recommendations(userId, 8),
    backlog(userId, 8),
    topCategories(userId)
  ]);
  return {
    stats,
    continuePlaying: cont,
    recommendations: recs,
    backlog: waiting,
    topCategories: categories,
    hasSignals: Number(stats.sessions) > 0 || Number(stats.favorites) > 0 || Number(stats.reviews) > 0
  };
}

export function formatPlayedTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  if (safe < 60) return `${safe}s`;
  const minutes = Math.floor(safe / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}
