-- Realtime multiplayer: match history, ELO ratings, queue metrics.
-- Idempotent: safe to re-run.

CREATE TABLE IF NOT EXISTS public.multiplayer_matches (
  id            bigserial PRIMARY KEY,
  room_id       text NOT NULL UNIQUE,
  engine        text NOT NULL DEFAULT 'neon-duel',
  status        text NOT NULL DEFAULT 'finished'
                CHECK (status IN ('live','finished','abandoned')),
  winner_id     uuid NULL,
  started_at    timestamptz NOT NULL DEFAULT now(),
  finished_at   timestamptz NULL,
  duration_ms   integer NULL,
  metadata      jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.multiplayer_match_players (
  match_id   bigint NOT NULL REFERENCES public.multiplayer_matches(id) ON DELETE CASCADE,
  player_id  uuid NOT NULL,
  team       smallint NOT NULL DEFAULT 0,
  score      integer NOT NULL DEFAULT 0,
  kills      integer NOT NULL DEFAULT 0,
  deaths     integer NOT NULL DEFAULT 0,
  elo_before integer NOT NULL DEFAULT 1200,
  elo_after  integer NOT NULL DEFAULT 1200,
  left_at    timestamptz NULL,
  PRIMARY KEY (match_id, player_id)
);

CREATE TABLE IF NOT EXISTS public.player_ratings (
  player_id    uuid PRIMARY KEY,
  rating       integer NOT NULL DEFAULT 1200,
  wins         integer NOT NULL DEFAULT 0,
  losses       integer NOT NULL DEFAULT 0,
  draws        integer NOT NULL DEFAULT 0,
  matches      integer NOT NULL DEFAULT 0,
  peak_rating  integer NOT NULL DEFAULT 1200,
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mp_matches_finished_at
  ON public.multiplayer_matches (finished_at DESC);
CREATE INDEX IF NOT EXISTS idx_mp_match_players_player
  ON public.multiplayer_match_players (player_id);
CREATE INDEX IF NOT EXISTS idx_player_ratings_rating
  ON public.player_ratings (rating DESC);

-- Anti-cheat audit trail for score submissions
CREATE TABLE IF NOT EXISTS public.score_audit (
  id             bigserial PRIMARY KEY,
  player_id      uuid NULL,
  engine         text NOT NULL,
  submitted      bigint NOT NULL,
  accepted       bigint NOT NULL,
  duration_ms    integer NOT NULL,
  reasons        text[] NOT NULL DEFAULT '{}',
  ip_hash        text NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_score_audit_player_engine
  ON public.score_audit (player_id, engine, created_at DESC);

-- Upsert helper for rating maintenance
CREATE OR REPLACE FUNCTION public.bump_rating(
  p_player uuid,
  p_delta integer,
  p_win boolean,
  p_loss boolean
) RETURNS void
LANGUAGE sql
SECURITY DEFINER
AS $$
  INSERT INTO public.player_ratings (player_id, rating, wins, losses, matches, peak_rating, updated_at)
  VALUES (p_player, GREATEST(0, 1200 + p_delta)::int,
          CASE WHEN p_win THEN 1 ELSE 0 END,
          CASE WHEN p_loss THEN 1 ELSE 0 END,
          1, GREATEST(1200, 1200 + p_delta)::int, now())
  ON CONFLICT (player_id) DO UPDATE SET
    rating = GREATEST(0, player_ratings.rating + p_delta)::int,
    wins = player_ratings.wins + CASE WHEN p_win THEN 1 ELSE 0 END,
    losses = player_ratings.losses + CASE WHEN p_loss THEN 1 ELSE 0 END,
    matches = player_ratings.matches + 1,
    peak_rating = GREATEST(player_ratings.peak_rating, player_ratings.rating + p_delta)::int,
    updated_at = now();
$$;
