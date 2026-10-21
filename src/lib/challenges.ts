import { q, one } from './db';

/* Daily challenge — 100% real data. The game of the day is picked deterministically
   from the published playable catalog by UTC day index; the board shows scores
   actually recorded today (play_sessions), and yesterday's champion is the real
   top scorer of yesterday's game. Nothing is simulated. */

export type ChallengeEntry = { username: string; score: number; at: string };

export async function playableCatalog(): Promise<{ id: number; title: string; slug: string; cover_image: string }[]> {
  return q(`SELECT id, title, slug, cover_image FROM gameverse.games
             WHERE status = 'published' AND game_type <> 'download' ORDER BY id`);
}

const dayIndex = (offsetDays = 0) => Math.floor(Date.now() / 86400000) + offsetDays;

export function challengeGameFor(catalog: { id: number; title: string; slug: string; cover_image: string }[], offsetDays = 0) {
  if (catalog.length === 0) return null;
  const idx = ((dayIndex(offsetDays) % catalog.length) + catalog.length) % catalog.length;
  return catalog[idx];
}

export async function dayBoard(gameId: number, offsetDays = 0, limit = 10): Promise<ChallengeEntry[]> {
  return q<ChallengeEntry>(
    `SELECT COALESCE(u.username, 'Player') AS username, p.score, p.completed_at AS at
       FROM gameverse.play_sessions p LEFT JOIN gameverse.users u ON u.id = p.user_id
      WHERE p.game_id = $1 AND p.score IS NOT NULL
        AND p.started_at >= date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' + make_interval(days => $2::int)
        AND p.started_at <  date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' + make_interval(days => $2::int + 1)
      ORDER BY p.score DESC, p.started_at ASC LIMIT $3`,
    [gameId, String(offsetDays), limit]
  );
}

export async function todaysChallenge() {
  const catalog = await playableCatalog();
  const game = challengeGameFor(catalog, 0);
  const yesterday = challengeGameFor(catalog, -1);
  const [board, yBoard] = await Promise.all([
    game ? dayBoard(game.id, 0, 10) : Promise.resolve([]),
    yesterday ? dayBoard(yesterday.id, -1, 1) : Promise.resolve([])
  ]);
  const playersToday = game
    ? (await one<{ n: string }>(
        `SELECT count(DISTINCT COALESCE(user_id::text, 'anon-' || id))::text AS n FROM gameverse.play_sessions
          WHERE game_id = $1 AND started_at >= date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'`,
        [game.id]
      ))?.n ?? '0'
    : '0';
  return { game, yesterday, board, champion: yBoard[0] ?? null, playersToday: Number(playersToday) };
}
