-- 023: per-game official/community screenshots (Wikimedia Commons, free licenses,
-- attribution stored per item). Additive only; default keeps old rows valid.
ALTER TABLE gameverse.games ADD COLUMN IF NOT EXISTS screenshots jsonb NOT NULL DEFAULT '[]'::jsonb;
