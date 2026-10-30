-- G3 (Global Platform P3): community — posts, comments, reactions, follows, notifications, reports.
-- STRICTLY ADDITIVE: new tables only.

CREATE TABLE IF NOT EXISTS gameverse.posts (
  id         SERIAL PRIMARY KEY,
  user_id    UUID NOT NULL REFERENCES gameverse.users(id) ON DELETE CASCADE,
  body       TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  game_id    INTEGER REFERENCES gameverse.games(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  edited_at  TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ            -- moderation soft-delete; history preserved
);
CREATE INDEX IF NOT EXISTS posts_created_idx ON gameverse.posts (created_at DESC);

CREATE TABLE IF NOT EXISTS gameverse.post_comments (
  id         SERIAL PRIMARY KEY,
  post_id    INTEGER NOT NULL REFERENCES gameverse.posts(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES gameverse.users(id) ON DELETE CASCADE,
  body       TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS post_comments_post_idx ON gameverse.post_comments (post_id);

CREATE TABLE IF NOT EXISTS gameverse.post_reactions (
  id         SERIAL PRIMARY KEY,
  post_id    INTEGER NOT NULL REFERENCES gameverse.posts(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES gameverse.users(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL DEFAULT 'like' CHECK (kind IN ('like','love','gg')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS gameverse.follows (
  follower_id UUID NOT NULL REFERENCES gameverse.users(id) ON DELETE CASCADE,
  followed_id UUID NOT NULL REFERENCES gameverse.users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, followed_id),
  CHECK (follower_id <> followed_id)
);

CREATE TABLE IF NOT EXISTS gameverse.notifications (
  id         SERIAL PRIMARY KEY,
  user_id    UUID NOT NULL REFERENCES gameverse.users(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL CHECK (kind IN ('comment','reaction','follow','mention','moderation')),
  body       TEXT NOT NULL DEFAULT '',
  link       TEXT NOT NULL DEFAULT '',
  read_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON gameverse.notifications (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS gameverse.community_reports (
  id          SERIAL PRIMARY KEY,
  reporter_id UUID REFERENCES gameverse.users(id) ON DELETE SET NULL,
  post_id     INTEGER REFERENCES gameverse.posts(id) ON DELETE CASCADE,
  comment_id  INTEGER REFERENCES gameverse.post_comments(id) ON DELETE CASCADE,
  reason      TEXT NOT NULL CHECK (char_length(reason) BETWEEN 3 AND 500),
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','reviewed','dismissed')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (post_id IS NOT NULL OR comment_id IS NOT NULL)
);
