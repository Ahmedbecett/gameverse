-- 039: Wave 8 Originals — 5 brand-new in-house HTML5 games (2026-12-07)
-- Laser Grid (rotation puzzle), Kart Rush (drift racer), Space Farm (cozy farm),
-- Neon Mines (minesweeper variant), Boss Rush Arena (boss fights).
-- Fully idempotent: ON CONFLICT DO NOTHING everywhere.

INSERT INTO gameverse.games
  (title, slug, description, long_description, category_id, platforms, game_type, play_kind, engine,
   cover_image, developer, publisher, permission_proof, license_type, source_note, version, released_at,
   requirements, instructions, status, link_status, link_checked_at)
VALUES
  ('Laser Grid', 'laser-grid',
   'Rotate mirror cells to route the laser beam to the receiver within the move budget.',
   'Laser Grid is GameVerse Studio''s optical routing puzzle. Rotate straight and corner mirrors across a 7x7 board to connect the golden emitter to the cyan receiver. Every rotation costs a move, eight escalating boards tighten the budget, and a live beam trace shows partial progress. One clean line of light clears the level.',
   (SELECT id FROM gameverse.categories WHERE slug = 'puzzle' LIMIT 1), ARRAY['Web'], 'play', 'original', 'laser-grid',
   '/covers/laser-grid.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Tap mirrors to rotate · route yellow beam to cyan receiver · R to reshuffle',
   'published', 'ok', now()),

  ('Kart Rush', 'kart-rush',
   'Drift-happy kart time trial: 3 laps, coin lines, boost pads, and slip-angle drift charging.',
   'Kart Rush is a punchy top-down kart racer. Hug the apex to charge drift boosts, sweep coin arcs for score multipliers, and hit cyan boost strips for raw speed. Three tightly wound laps against the clock with live best-lap tracking — clean racing pays, walls cost grip and time. Procedural circuit dressing every session.',
   (SELECT id FROM gameverse.categories WHERE slug = 'racing' LIMIT 1), ARRAY['Web'], 'play', 'original', 'kart-rush',
   '/covers/kart-rush.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'WASD / arrows · hold pointer to drive · drift hard for boost · 3 laps · collect coins',
   'published', 'ok', now()),

  ('Space Farm', 'space-farm',
   'Cozy alien farm: plant three crop tiers, water for speed, harvest before meteors strike.',
   'Space Farm is a chill-but-tense grid grower. Choose between Lumen Pods, Nebula Berries, and Comet Melons — plant, water for a growth surge, then harvest ripe crops for gold. Every few seconds a meteor screams down and can vaporize a plot, so greed has a cost. Survive eight days, bank the harvest, and beat your high score.',
   (SELECT id FROM gameverse.categories WHERE slug = 'sandbox' LIMIT 1), ARRAY['Web'], 'play', 'original', 'space-farm',
   '/covers/space-farm.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Keys 1-3 pick seed · tap empty plot to plant · tap crop to water · tap ripe crop to harvest',
   'published', 'ok', now()),

  ('Neon Mines', 'neon-mines',
   'Neon minesweeper on a 10x8 field: first-click safety, flags, chording, and clear-speed bonus.',
   'Neon Mines is the logic classic reborn in synthwave chrome. Your opening click is always safe, right-click plants a flag, and clicking a satisfied number chord-opens the neighborhood. Chain flood-clears for multipliers, race the clock for the clear-speed bonus, and clear the full 10x8 field without touching the 12 hidden charges.',
   (SELECT id FROM gameverse.categories WHERE slug = 'puzzle' LIMIT 1), ARRAY['Web'], 'play', 'original', 'neon-mines',
   '/covers/neon-mines.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Left-click open · right-click flag · click a number to chord-open when flags match',
   'published', 'ok', now()),

  ('Boss Rush Arena', 'boss-rush-arena',
   'Three-phase boss gauntlet: dodge bullet patterns, charge your cannon, and topple the triad.',
   'Boss Rush Arena distills action games into three escalating duels. The Hex Warden paints radial bursts, the Void Serpent fires aimed fans, and the Neon Colossus spirals enraged bullets when its HP drops below 40%. Hold to charge your cannon for heavier rounds, dodge with keyboard or pointer, and chain score between phases. Clear all three for the completion bonus.',
   (SELECT id FROM gameverse.categories WHERE slug = 'action' LIMIT 1), ARRAY['Web'], 'play', 'original', 'boss-rush-arena',
   '/covers/boss-rush-arena.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   '← → / pointer to move · hold Space / click to charge · release to fire · 3 bosses',
   'published', 'ok', now())
ON CONFLICT (slug) DO NOTHING;

INSERT INTO gameverse.games_i18n (game_id, lang, description)
SELECT g.id, v.lang, v.description
FROM (VALUES
  ('laser-grid','ar','أدار خلايا المرايا لتوجيه شعاع الليزر إلى المستقبل ضمن ميزانية الحركات.'),
  ('laser-grid','fr','Faites pivoter les miroirs pour router le laser jusqu''au récepteur dans le budget de coups.'),
  ('laser-grid','es','Rota los espejos para enrutar el láser hasta el receptor con el presupuesto de movimientos.'),
  ('laser-grid','pt-BR','Gire os espelhos para rotear o laser até o receptor no orçamento de movimentos.'),
  ('laser-grid','tr','Aynaları döndürüp lazeri alıcıya, hamle bütçesi içinde yönlendir.'),
  ('laser-grid','id','Putar cermin untuk alirkan laser ke penerima dalam anggaran langkah.'),

  ('kart-rush','ar','سباق كارت دريفت: 3 لفات، صفوف عملات، لوحات تعزيز، وشحن دريفت.'),
  ('kart-rush','fr','Kart drift : 3 tours, lignes de pièces, pads de boost et charge de dérapage.'),
  ('kart-rush','es','Kart drift: 3 vueltas, monedas, pads de boost y carga de derrape.'),
  ('kart-rush','pt-BR','Kart drift: 3 voltas, moedas, pads de boost e carga de derrapagem.'),
  ('kart-rush','tr','Kart drift: 3 tur, madalyon hatları, boost pedleri ve drift şarjı.'),
  ('kart-rush','id','Kart drift: 3 lap, koin, boost pad, dan isi drift.'),

  ('space-farm','ar','مزرة فضائية مريحة: ازرع ثلاث درجات، اسقِ للنمو، واحصد قبل النيازك.'),
  ('space-farm','fr','Ferme spatiale cosy : plantez trois cultures, arrosez et récoltez avant les météores.'),
  ('space-farm','es','Granja espacial: planta tres cultivos, riega y cosecha antes de los meteoros.'),
  ('space-farm','pt-BR','Fazenda espacial: plante três cultivos, regue e colha antes dos meteoros.'),
  ('space-farm','tr','Uzay çiftliği rahat: üç ekin dik, sula ve meteorlardan önce hasat et.'),
  ('space-farm','id','Kebun luar angkasa: tanam 3 jenis, siram, panen sebelum meteor.'),

  ('neon-mines','ar','رمح مناجع نيون في10×8: نقرة أولى آمنة، علامات، وفتح متسلسل.'),
  ('neon-mines','fr','Démineur néon 10x8 : premier clic sûr, drapeaux, ouverture groupée.'),
  ('neon-mines','es','Buscaminas neón 10x8: primer clic seguro, banderas y apertura en cadena.'),
  ('neon-mines','pt-BR','Caça-minas neon 10x8: primeiro clique seguro, bandeiras e abertura em cadeia.'),
  ('neon-mines','tr','Neon mayın tarlası 10x8: ilk tıklama güvenli, bayrak ve koro açılışı.'),
  ('neon-mines','id','Minesweeper neon 10x8: klik pertama aman, bendera, dan chord open.'),

  ('boss-rush-arena','ar','ثلاثة زعماء متتالية: تفادِ أنماط الرصاص، اشحن مدفعك، واهزم الثلاثي.'),
  ('boss-rush-arena','fr','Gauntlet de 3 boss : esquivez les motifs, chargez votre canon et abattez le trio.'),
  ('boss-rush-arena', 'es','Tres jefes: esquiva patrones, carga el cañón y derriba al trío.'),
  ('boss-rush-arena','pt-BR','Três chefes: desvie padrões, carregue o canhão e derrube o trio.'),
  ('boss-rush-arena','tr','Üç patron: deseni kaçın, topu şarj et ve üçlüyü devir.'),
  ('boss-rush-arena','id','Tiga bos: hindari pola, isi meriam, dan tumbangkan trio.') AS v(slug, lang, description)
JOIN gameverse.games g ON g.slug = v.slug
ON CONFLICT (game_id, lang) DO NOTHING;

INSERT INTO gameverse.collection_items (collection_id, game_id, position, note)
SELECT c.id, g.id, v.pos, v.note
FROM (VALUES
  ('boss-rush-arena', 21, 'Three-bullet-pattern boss gauntlet with charge shots and enrage phases.'),
  ('kart-rush', 22, 'Drift-boost kart time trial with coins and live best-lap tracking.')
) AS v(slug, pos, note)
JOIN gameverse.collections c ON c.slug = 'editors-picks'
JOIN gameverse.games g ON g.slug = v.slug
ON CONFLICT (collection_id, game_id) DO NOTHING;
