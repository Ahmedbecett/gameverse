-- Game source governance: publisher + written-permission evidence per game (partnerships program §6).
ALTER TABLE gameverse.games ADD COLUMN IF NOT EXISTS publisher TEXT NOT NULL DEFAULT '';
ALTER TABLE gameverse.games ADD COLUMN IF NOT EXISTS permission_proof TEXT NOT NULL DEFAULT '';
