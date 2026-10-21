-- R101 bundle A4: self-hosted lite analytics (real pageviews, visitor country from
-- Vercel edge header). No third-party trackers, no fake numbers.
CREATE TABLE IF NOT EXISTS gameverse.pageviews (
  id BIGSERIAL PRIMARY KEY,
  path TEXT NOT NULL,
  country TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pageviews_created_idx ON gameverse.pageviews (created_at DESC);
CREATE INDEX IF NOT EXISTS pageviews_path_idx ON gameverse.pageviews (path);
