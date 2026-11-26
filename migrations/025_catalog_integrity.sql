-- Add missing standard categories and repair only uncategorized bundled titles.
-- Existing categories, artwork, statuses and editorial assignments are untouched.
INSERT INTO gameverse.categories (slug, name, description) VALUES
  ('puzzle', 'Puzzle', 'Brain teasers, memory and logic games.'),
  ('adventure', 'Adventure', 'Explore worlds, jump trails and dungeon depths.'),
  ('racing', 'Racing', 'Speed, lanes and karts — against the clock or the field.'),
  ('strategy', 'Strategy', 'Build, plan and out-think your opponents.'),
  ('action', 'Action', 'High-stakes worlds and iconic open-world classics.'),
  ('sandbox', 'Sandbox', 'Build, explore and shape worlds without limits.')
ON CONFLICT (slug) DO NOTHING;

UPDATE gameverse.games g SET category_id = c.id
FROM (VALUES ('shadow-dash','action'), ('jewel-quest','puzzle'), ('nitro-street','racing'),
  ('orbit-catch','action'), ('brick-storm','action'), ('pixel-peaks','adventure'),
  ('star-siege','action'), ('supertux','adventure'), ('rune-bastion','strategy'),
  ('pocket-putt','puzzle'), ('nova-horde','action'), ('crate-courier','puzzle'),
  ('silver-tilt','action'), ('dune-duel','strategy'), ('meteor-catch','action')) AS v(slug, category)
JOIN gameverse.categories c ON c.slug = v.category
WHERE g.slug = v.slug AND g.category_id IS NULL;
