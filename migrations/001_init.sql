-- GameVerse schema (additive: new schema inside the owner's existing Neon instance).
CREATE SCHEMA IF NOT EXISTS gameverse;

CREATE TABLE IF NOT EXISTS gameverse.users (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username    TEXT,
  email       TEXT NOT NULL UNIQUE,
  avatar      TEXT,
  role        TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  language    TEXT NOT NULL DEFAULT 'en',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gameverse.categories (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  slug        TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT ''
);

-- Categories must exist before later content migrations on a fresh database.
INSERT INTO gameverse.categories (slug, name, description) VALUES
  ('puzzle', 'Puzzle', 'Brain teasers, memory and logic games.'),
  ('adventure', 'Adventure', 'Explore worlds, jump trails and dungeon depths.'),
  ('racing', 'Racing', 'Speed, lanes and karts — against the clock or the field.'),
  ('strategy', 'Strategy', 'Build, plan and out-think your opponents.'),
  ('action', 'Action', 'High-stakes worlds and iconic open-world classics.'),
  ('sandbox', 'Sandbox', 'Build, explore and shape worlds without limits.')
ON CONFLICT (slug) DO NOTHING;

CREATE TABLE IF NOT EXISTS gameverse.games (
  id            SERIAL PRIMARY KEY,
  title         TEXT NOT NULL,
  slug          TEXT NOT NULL UNIQUE,
  description   TEXT NOT NULL,
  long_description TEXT NOT NULL DEFAULT '',
  category_id   INTEGER REFERENCES gameverse.categories(id) ON DELETE SET NULL,
  platforms     TEXT[] NOT NULL DEFAULT '{}',
  game_type     TEXT NOT NULL CHECK (game_type IN ('play','download','both')),
  play_kind     TEXT CHECK (play_kind IN ('original','external')),
  engine        TEXT,                       -- bundled original engine key (memory-grid, numfuse, pixel-trail, neon-lane)
  play_url      TEXT,                       -- external sandboxed play URL (never same-origin session access)
  download_url  TEXT,                       -- official source page
  download_assets JSONB NOT NULL DEFAULT '[]',  -- [{label,url,size_bytes}] verified official artifacts
  cover_image   TEXT NOT NULL DEFAULT '',
  developer     TEXT NOT NULL DEFAULT '',
  license_type  TEXT NOT NULL DEFAULT '',
  source_note   TEXT NOT NULL DEFAULT '',
  version       TEXT NOT NULL DEFAULT '',
  file_size_bytes BIGINT,
  released_at   TIMESTAMPTZ,
  requirements  TEXT NOT NULL DEFAULT '',
  instructions  TEXT NOT NULL DEFAULT '',
  status        TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','review','published','disabled')),
  link_status   TEXT NOT NULL DEFAULT 'unchecked' CHECK (link_status IN ('unchecked','ok','broken')),
  link_checked_at TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS games_status_idx ON gameverse.games (status);
CREATE INDEX IF NOT EXISTS games_category_idx ON gameverse.games (category_id);
CREATE INDEX IF NOT EXISTS games_slug_idx ON gameverse.games (slug);

CREATE TABLE IF NOT EXISTS gameverse.favorites (
  id         SERIAL PRIMARY KEY,
  user_id    UUID NOT NULL REFERENCES gameverse.users(id) ON DELETE CASCADE,
  game_id    INTEGER NOT NULL REFERENCES gameverse.games(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, game_id)
);

CREATE TABLE IF NOT EXISTS gameverse.reviews (
  id         SERIAL PRIMARY KEY,
  user_id    UUID NOT NULL REFERENCES gameverse.users(id) ON DELETE CASCADE,
  game_id    INTEGER NOT NULL REFERENCES gameverse.games(id) ON DELETE CASCADE,
  rating     INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment    TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, game_id)   -- one review per player per game
);
CREATE INDEX IF NOT EXISTS reviews_game_idx ON gameverse.reviews (game_id);

CREATE TABLE IF NOT EXISTS gameverse.play_sessions (
  id           SERIAL PRIMARY KEY,
  user_id      UUID REFERENCES gameverse.users(id) ON DELETE SET NULL,
  game_id      INTEGER NOT NULL REFERENCES gameverse.games(id) ON DELETE CASCADE,
  score        INTEGER,
  duration_sec INTEGER,
  started_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS play_sessions_game_idx ON gameverse.play_sessions (game_id);

CREATE TABLE IF NOT EXISTS gameverse.downloads (
  id         SERIAL PRIMARY KEY,
  user_id    UUID REFERENCES gameverse.users(id) ON DELETE SET NULL,
  game_id    INTEGER NOT NULL REFERENCES gameverse.games(id) ON DELETE CASCADE,
  source_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS downloads_game_idx ON gameverse.downloads (game_id);

CREATE TABLE IF NOT EXISTS gameverse.reports (
  id         SERIAL PRIMARY KEY,
  user_id    UUID REFERENCES gameverse.users(id) ON DELETE SET NULL,
  game_id    INTEGER NOT NULL REFERENCES gameverse.games(id) ON DELETE CASCADE,
  reason     TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','reviewed','dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Auth infrastructure (sessions for admin + signed-in players, OTP fallback, rate limits).
CREATE TABLE IF NOT EXISTS gameverse.sessions (
  id         SERIAL PRIMARY KEY,
  email      TEXT NOT NULL,
  user_id    UUID REFERENCES gameverse.users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS gameverse.otps (
  id         SERIAL PRIMARY KEY,
  email      TEXT NOT NULL,
  code_hash  TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS gameverse.rate_limits (
  id  SERIAL PRIMARY KEY,
  key TEXT NOT NULL,
  ts  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rate_limits_key_ts_idx ON gameverse.rate_limits (key, ts);
