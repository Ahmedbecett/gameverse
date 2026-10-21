-- R107: opt-in weekly email digest (Brevo, same account as OTP flow).
ALTER TABLE gameverse.users ADD COLUMN IF NOT EXISTS digest_optin BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE gameverse.users ADD COLUMN IF NOT EXISTS digest_last_sent TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS gameverse.digest_sends (
  id         BIGSERIAL PRIMARY KEY,
  user_id    UUID NOT NULL REFERENCES gameverse.users(id) ON DELETE CASCADE,
  status     TEXT NOT NULL,           -- 'accepted' | 'failed'
  detail     TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS digest_sends_user_idx ON gameverse.digest_sends (user_id, created_at DESC);
