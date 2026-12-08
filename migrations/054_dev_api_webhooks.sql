-- Developer platform depth: API keys + outbound webhooks. Idempotent.

CREATE TABLE IF NOT EXISTS gameverse.dev_api_keys (
  id            SERIAL PRIMARY KEY,
  studio_id     INTEGER NOT NULL REFERENCES gameverse.dev_studios(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  key_hash      TEXT NOT NULL UNIQUE,          -- sha256 of the raw key; raw shown once
  key_prefix    TEXT NOT NULL,                 -- first 10 chars for display (gvk_ab12cd…)
  scopes        TEXT[] NOT NULL DEFAULT '{read}',
  last_used_at  TIMESTAMPTZ NULL,
  revoked_at    TIMESTAMPTZ NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_dev_api_keys_studio ON gameverse.dev_api_keys (studio_id);

CREATE TABLE IF NOT EXISTS gameverse.dev_webhooks (
  id             SERIAL PRIMARY KEY,
  studio_id      INTEGER NOT NULL REFERENCES gameverse.dev_studios(id) ON DELETE CASCADE,
  url            TEXT NOT NULL,
  secret         TEXT NOT NULL,                -- HMAC-SHA256 signing secret
  events         TEXT[] NOT NULL DEFAULT '{submission.updated,submission.published}',
  active         BOOLEAN NOT NULL DEFAULT true,
  last_status    INTEGER NULL,
  last_delivery_at TIMESTAMPTZ NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_dev_webhooks_studio ON gameverse.dev_webhooks (studio_id);
