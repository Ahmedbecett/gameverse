-- R109: session management — remember where each login came from.
ALTER TABLE gameverse.sessions ADD COLUMN IF NOT EXISTS user_agent TEXT;
ALTER TABLE gameverse.sessions ADD COLUMN IF NOT EXISTS ip TEXT;
