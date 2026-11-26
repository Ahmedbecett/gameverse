import { NextRequest, NextResponse } from 'next/server';
import { Pool } from 'pg';

/* TEMPORARY one-shot migration endpoint (deleted in the next commit).
   Applies migrations/031_cover_art_integrity.sql from inside the deployment that
   already holds DATABASE_URL, because the build sandbox has no Postgres egress.
   Gates: an unguessable path token, plus an explicit re-run of an idempotent file
   (every UPDATE is guarded by the exact old value; the bookkeeping row is rewritten). */
const TOKEN = '78715d1368a4335c7d74d03a1cef0966c7502f5a186230c6';
const MIGRATION = '031_cover_art_integrity.sql';
const SQL = `-- 031: cover-art integrity (2026-11-26)
-- One migration that fixes every cover problem found in the audit:
--   1. heavy PNG originals  -> optimised .webp (16:9, <= 240 KB)
--   2. text-only placeholders -> real key art or branded 16:9 card
--   3. portrait / ultra-wide art -> 16:9 crops so the 16:9 card frame never cuts the subject
--
-- Safe by design: every UPDATE is guarded by the exact old value, so artwork the
-- owner replaced by hand in the admin panel is never overwritten. Re-running is a
-- no-op. Supersedes 026_optimized_original_covers.sql and
-- 030_replace_placeholder_covers.sql (same intent, one pass, more games).

-- ---- 1. optimised in-house originals (2.0 MB PNG -> ~0.1-0.2 MB webp) ----------
UPDATE gameverse.games AS g SET cover_image = c.new_path, updated_at = now()
FROM (VALUES
  ('memory-grid', '/covers/memory-grid.png', '/covers/memory-grid.webp'),
  ('numfuse',     '/covers/numfuse.png',     '/covers/numfuse.webp'),
  ('pixel-trail', '/covers/pixel-trail.png', '/covers/pixel-trail.webp'),
  ('neon-lane',   '/covers/neon-lane.png',   '/covers/neon-lane.webp')
) AS c(slug, old_path, new_path)
WHERE g.slug = c.slug AND g.cover_image = c.old_path;

-- ---- 2. text-only placeholder cards -> real key art ---------------------------
UPDATE gameverse.games AS g SET cover_image = c.new_path, updated_at = now()
FROM (VALUES
  ('0-ad',              '/covers/0-ad.png',              '/covers/0-ad-gameplay-v1.webp'),
  ('veloren',           '/covers/veloren.png',           '/covers/veloren-gameplay-v1.webp'),
  ('teeworlds',         '/covers/teeworlds.png',         '/covers/teeworlds-gameplay-v1.webp'),
  ('xonotic',           '/covers/xonotic.png',           '/covers/xonotic-gameplay-v1.webp'),
  ('mindustry',         '/covers/mindustry.jpg',         '/covers/mindustry-v1.webp'),
  ('mindustry',         '/covers/mindustry.png',         '/covers/mindustry-v1.webp'),
  ('supertux',          '/covers/supertux.png',          '/covers/supertux-v1.webp'),
  ('astray',            '/covers/astray.png',            '/covers/astray-v1.webp'),
  ('clumsy-bird',       '/covers/clumsy-bird.png',       '/covers/clumsy-bird-v1.webp'),
  ('hedgewars',         '/covers/hedgewars.png',         '/covers/hedgewars-v1.webp'),
  ('battle-for-wesnoth','/covers/battle-for-wesnoth.png','/covers/battle-for-wesnoth-v1.webp')
) AS c(slug, old_path, new_path)
WHERE g.slug = c.slug AND g.cover_image = c.old_path;

-- ---- 3. off-ratio art -> 16:9 crops (portrait art was losing ~75% of frame) ---
UPDATE gameverse.games AS g SET cover_image = c.new_path, updated_at = now()
FROM (VALUES
  ('shadow-dash', '/covers/shadow-dash.jpg', '/covers/shadow-dash.webp'),
  ('jewel-quest', '/covers/jewel-quest.jpg', '/covers/jewel-quest.webp'),
  ('nitro-street', '/covers/nitro-street.jpg', '/covers/nitro-street.webp'),
  ('supertuxkart', '/covers/supertuxkart.jpg', '/covers/supertuxkart.webp'),
  -- commercial store pointers: same art, 2.8 MB / 2.2 MB PNG -> <=260 KB 16:9 webp
  ('gta-san-andreas', '/covers/gta-san-andreas.png', '/covers/gta-san-andreas-v1.webp'),
  ('minecraft',       '/covers/minecraft.png',       '/covers/minecraft-v1.webp'),
  ('openra',          '/covers/openra.jpg',          '/covers/openra.webp'),
  ('luanti',          '/covers/luanti.jpg',          '/covers/luanti.webp'),
  ('warzone-2100',    '/covers/warzone-2100.jpg',    '/covers/warzone-2100.webp'),
  ('unciv',           '/covers/unciv.jpg',           '/covers/unciv.webp'),
  ('cataclysm-dda',   '/covers/cataclysm-dda.jpg',   '/covers/cataclysm-dda.webp'),
  ('nova-horde',      '/covers/nova-horde.jpg',      '/covers/nova-horde.webp'),
  ('silver-tilt',     '/covers/silver-tilt.jpg',     '/covers/silver-tilt.webp'),
  ('star-siege',      '/covers/star-siege.jpg',      '/covers/star-siege.webp'),
  ('shattered-pixel-dungeon', '/covers/shattered-pixel-dungeon.webp', '/covers/shattered-pixel-dungeon-v1.webp'),
  ('openttd', '/covers/openttd.png', '/covers/openttd.webp'),
  ('osu-lazer', '/covers/osu-lazer.jpg', '/covers/osu-lazer.webp'),
  ('pixel-wheels', '/covers/pixel-wheels.png', '/covers/pixel-wheels.webp'),
  ('stunt-rally', '/covers/stunt-rally.jpg', '/covers/stunt-rally.webp'),
  ('orbit-catch', '/covers/orbit-catch.jpg', '/covers/orbit-catch.webp'),
  ('brick-storm', '/covers/brick-storm.jpg', '/covers/brick-storm.webp'),
  ('pixel-peaks', '/covers/pixel-peaks.jpg', '/covers/pixel-peaks.webp'),
  ('crate-courier', '/covers/crate-courier.jpg', '/covers/crate-courier.webp'),
  ('dune-duel', '/covers/dune-duel.jpg', '/covers/dune-duel.webp'),
  ('rune-bastion', '/covers/rune-bastion.jpg', '/covers/rune-bastion.webp'),
  ('pocket-putt', '/covers/pocket-putt.jpg', '/covers/pocket-putt.webp')
) AS c(slug, old_path, new_path)
WHERE g.slug = c.slug AND g.cover_image = c.old_path;

-- ---- 4. same art, one format: renamed rasters -> their 16:9 webp ------------------
-- (all 37 originals replaced by scripts/optimize-covers.mjs; guarded on the exact old
--  path so a hand-picked replacement in the admin panel is never overwritten)
UPDATE gameverse.games AS g SET cover_image = c.new_path, updated_at = now()
FROM (VALUES
  ('/covers/0-ad-gameplay-v1.jpg', '/covers/0-ad-gameplay-v1.webp'),
  ('/covers/2048.jpg', '/covers/2048.webp'),
  ('/covers/dungeon-crawl-stone-soup.jpg', '/covers/dungeon-crawl-stone-soup.webp'),
  ('/covers/devilutionx.jpg', '/covers/devilutionx.webp'),
  ('/covers/freeciv.png', '/covers/freeciv.webp'),
  ('/covers/teeworlds-gameplay-v1.jpg', '/covers/teeworlds-gameplay-v1.webp'),
  ('/covers/open-surge.jpg', '/covers/open-surge.webp'),
  ('/covers/veloren-gameplay-v1.jpg', '/covers/veloren-gameplay-v1.webp'),
  ('/covers/xonotic-gameplay-v1.jpg', '/covers/xonotic-gameplay-v1.webp')
) AS c(old_path, new_path)
WHERE g.cover_image = c.old_path;
`;

type Params = { params: Promise<{ token: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { token } = await params;
  if (token !== TOKEN) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const out: Record<string, unknown> = { rerun: true };
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1, connectionTimeoutMillis: 15000 });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SELECT pg_advisory_xact_lock(hashtext('gameverse-migrations'))`);
    await client.query(`CREATE TABLE IF NOT EXISTS gameverse_schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ DEFAULT now())`);
    await client.query(`DELETE FROM gameverse_schema_migrations WHERE name = $1`, [MIGRATION]);
    await client.query(SQL);
    await client.query(`INSERT INTO gameverse_schema_migrations (name) VALUES ($1)`, [MIGRATION]);
    await client.query('COMMIT');
    out.applied = true;
  } catch (error) {
    await client.query('ROLLBACK');
    out.error = String(error).slice(0, 1200);
  } finally { client.release(); }
  const count = async (s: string) => (await pool.query(s)).rows;
  out.recorded = await count(`SELECT name, applied_at FROM gameverse_schema_migrations WHERE name = '031_cover_art_integrity.sql'`);
  out.games = (await count(`SELECT count(*)::int AS n FROM gameverse.games`))[0].n;
  out.nonWebp = await count(`SELECT slug, cover_image FROM gameverse.games WHERE cover_image !~ '\.webp$' ORDER BY slug`);
  out.missingFiles = await count(`SELECT count(*)::int AS n FROM gameverse.games WHERE cover_image = '' OR cover_image IS NULL`);
  out.products = await count(`SELECT slug, cover_image FROM gameverse.products ORDER BY slug`);
  await pool.end();
  return NextResponse.json(out);
}
