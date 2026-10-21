-- R103: Full platform expansion — self-service developer portal, achievements,
-- daily challenges support, partnership inquiries, system events (audit/monitoring).
-- Additive only. Idempotent.

-- ---------- developer portal ----------
CREATE TABLE IF NOT EXISTS gameverse.dev_studios (
  id            SERIAL PRIMARY KEY,
  user_id       UUID NOT NULL UNIQUE REFERENCES gameverse.users(id) ON DELETE CASCADE,
  studio_name   TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  website       TEXT NOT NULL DEFAULT '',
  bio           TEXT NOT NULL DEFAULT '',
  ad_prefs      TEXT NOT NULL DEFAULT 'standard',
  monetization  TEXT NOT NULL DEFAULT 'none',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gameverse.dev_submissions (
  id              SERIAL PRIMARY KEY,
  studio_id       INTEGER NOT NULL REFERENCES gameverse.dev_studios(id) ON DELETE CASCADE,
  title           TEXT NOT NULL,
  description     TEXT NOT NULL DEFAULT '',
  instructions    TEXT NOT NULL DEFAULT '',
  category_id     INTEGER REFERENCES gameverse.categories(id) ON DELETE SET NULL,
  devices         TEXT[] NOT NULL DEFAULT '{desktop}',
  ownership       TEXT NOT NULL DEFAULT '',          -- rights declaration by the studio
  play_url        TEXT NOT NULL DEFAULT '',          -- optional approved external playable URL
  build_entry     TEXT NOT NULL DEFAULT '',          -- e.g. index.html (uploaded ZIP builds)
  build_size      INTEGER NOT NULL DEFAULT 0,        -- compressed upload bytes
  build_files     INTEGER NOT NULL DEFAULT 0,
  version         INTEGER NOT NULL DEFAULT 1,
  status          TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','submitted','under_review','approved','rejected','published','suspended','removed')),
  security_report JSONB NOT NULL DEFAULT '{}',
  review_notes    TEXT NOT NULL DEFAULT '',
  reviewed_at     TIMESTAMPTZ,
  reviewed_by     TEXT,
  published_game_id INTEGER REFERENCES gameverse.games(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dev_submissions_status_idx ON gameverse.dev_submissions (status);
CREATE INDEX IF NOT EXISTS dev_submissions_studio_idx ON gameverse.dev_submissions (studio_id);

-- Uploaded build files live in Postgres (free tier friendly; Vercel has no writable FS).
CREATE TABLE IF NOT EXISTS gameverse.dev_build_files (
  id            BIGSERIAL PRIMARY KEY,
  submission_id INTEGER NOT NULL REFERENCES gameverse.dev_submissions(id) ON DELETE CASCADE,
  path          TEXT NOT NULL,
  mime          TEXT NOT NULL DEFAULT 'application/octet-stream',
  size          INTEGER NOT NULL DEFAULT 0,
  data          BYTEA NOT NULL,
  UNIQUE (submission_id, path)
);

-- Full audit trail per submission (spec: maintain an audit trail).
CREATE TABLE IF NOT EXISTS gameverse.dev_submission_events (
  id            BIGSERIAL PRIMARY KEY,
  submission_id INTEGER NOT NULL REFERENCES gameverse.dev_submissions(id) ON DELETE CASCADE,
  actor         TEXT NOT NULL DEFAULT 'system',
  action        TEXT NOT NULL,
  note          TEXT NOT NULL DEFAULT '',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dev_events_submission_idx ON gameverse.dev_submission_events (submission_id);

-- ---------- achievements (real actions only) ----------
CREATE TABLE IF NOT EXISTS gameverse.achievements (
  id          SERIAL PRIMARY KEY,
  key         TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  name_ar     TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  description_ar TEXT NOT NULL DEFAULT '',
  icon        TEXT NOT NULL DEFAULT '★',
  threshold   INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS gameverse.user_achievements (
  user_id        UUID NOT NULL REFERENCES gameverse.users(id) ON DELETE CASCADE,
  achievement_id INTEGER NOT NULL REFERENCES gameverse.achievements(id) ON DELETE CASCADE,
  awarded_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, achievement_id)
);

INSERT INTO gameverse.achievements (key, name, name_ar, description, description_ar, icon, threshold) VALUES
  ('newcomer',   'Welcome',        'أهلاً بك',      'Created a GameVerse account.',                 'أنشأت حساباً على GameVerse.',                     '🎉', 1),
  ('first-play', 'First Play',     'أول لعبة',      'Completed your first play session.',           'أكملت أول جلسة لعب.',                             '🕹️', 1),
  ('explorer',   'Explorer',       'مستكشف',        'Played 5 different games.',                    'لعبت 5 ألعاب مختلفة.',                            '🧭', 5),
  ('veteran',    'Veteran',        'مخضرم',         'Completed 25 play sessions.',                  'أكملت 25 جلسة لعب.',                              '🏆', 25),
  ('critic',     'Critic',         'ناقد',          'Published your first review.',                 'نشرت أول تقييم لك.',                              '✍️', 1),
  ('collector',  'Collector',      'جامع',          'Favorited 5 games.',                           'أضفت 5 ألعاب إلى المفضلة.',                       '❤️', 5),
  ('scorer-1k',  'Score 1,000',    'ألف نقطة',      'Reached 1,000+ points in one session.',        'بلغت 1000+ نقطة في جلسة واحدة.',                  '💯', 1000),
  ('scorer-5k',  'Score 5,000',    'خمسة آلاف',     'Reached 5,000+ points in one session.',        'بلغت 5000+ نقطة في جلسة واحدة.',                  '🔥', 5000)
ON CONFLICT (key) DO NOTHING;

-- ---------- partnership & licensing center ----------
CREATE TABLE IF NOT EXISTS gameverse.partnership_inquiries (
  id         SERIAL PRIMARY KEY,
  company    TEXT NOT NULL,
  email      TEXT NOT NULL,
  website    TEXT NOT NULL DEFAULT '',
  kind       TEXT NOT NULL DEFAULT 'html5',
  message    TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','negotiating','signed','declined')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- system events (error monitoring + platform audit) ----------
CREATE TABLE IF NOT EXISTS gameverse.system_events (
  id         BIGSERIAL PRIMARY KEY,
  kind       TEXT NOT NULL,
  detail     JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS system_events_kind_idx ON gameverse.system_events (kind, created_at DESC);
