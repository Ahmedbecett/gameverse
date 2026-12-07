-- Original game; keep existing editorial changes on repeated application.
INSERT INTO gameverse.games
  (title, slug, description, long_description, category_id, platforms, game_type, play_kind, engine,
   cover_image, developer, publisher, permission_proof, license_type, source_note, version,
   requirements, instructions, status, link_status)
VALUES
  ('Meteor Catch', 'meteor-catch',
   'Catch falling stars and dodge meteors in a quick arcade challenge.',
   'Meteor Catch is an original GameVerse arcade game. Move your catcher to collect stars while avoiding falling meteors. Each star earns ten points; three meteor hits end the run. The pace increases as you survive. Play with arrow keys or drag on a touch screen.',
   (SELECT id FROM gameverse.categories WHERE slug = 'action' LIMIT 1), ARRAY['Web'], 'play', 'original', 'meteor-catch',
   '/covers/meteor-catch.svg', 'GameVerse Studio', 'GameVerse', 'In-house original', 'Original — GameVerse owned',
   'Original GameVerse engine and cover artwork.', '1.0.0', '',
   'Use left and right arrows or A and D; on touch screens drag the catcher. Catch stars and avoid meteors.', 'published', 'unchecked')
ON CONFLICT (slug) DO NOTHING;
