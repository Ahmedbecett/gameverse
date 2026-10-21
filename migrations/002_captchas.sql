-- Server-verified anti-bot challenges (single use, short lived).
CREATE TABLE IF NOT EXISTS gameverse.captchas (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  answer_hash TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS captchas_expires_idx ON gameverse.captchas (expires_at);
