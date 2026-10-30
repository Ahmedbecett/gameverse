-- G4 (Global Platform P4): developer promotional assets (stored in DB bytes — Vercel FS is read-only).
CREATE TABLE IF NOT EXISTS gameverse.dev_assets (
  id            BIGSERIAL PRIMARY KEY,
  submission_id INTEGER NOT NULL REFERENCES gameverse.dev_submissions(id) ON DELETE CASCADE,
  kind          TEXT NOT NULL CHECK (kind IN ('cover','screenshot','logo')),
  mime          TEXT NOT NULL CHECK (mime IN ('image/png','image/jpeg','image/webp')),
  size          INTEGER NOT NULL CHECK (size BETWEEN 1 AND 2097152),
  data          BYTEA NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dev_assets_submission_idx ON gameverse.dev_assets (submission_id);

-- G5 (P5): news extensions — article kinds, stable slugs, update stamps.
ALTER TABLE gameverse.news ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'news' CHECK (kind IN ('news','review','guide'));
ALTER TABLE gameverse.news ADD COLUMN IF NOT EXISTS slug TEXT;
UPDATE gameverse.news SET slug = 'article-' || id WHERE slug IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS news_slug_idx ON gameverse.news (slug);
ALTER TABLE gameverse.news ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;
