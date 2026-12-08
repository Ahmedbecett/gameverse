-- 034: Wave 3 Originals — 5 brand-new in-house HTML5 games (2026-12-07)
-- Neon Snake (timed-gold snake), Quantum Fall (hold/rotate stacker), Volt Hopper
-- (one-button flyer), Mine Sweep (neon minesweeper), Paddle Clash (3-mode paddle sports).
-- Fully idempotent: ON CONFLICT DO NOTHING everywhere.

-- 1. Insert the 5 new GameVerse Studio Original HTML5 Games (bringing Originals to 31)
INSERT INTO gameverse.games
  (title, slug, description, long_description, category_id, platforms, game_type, play_kind, engine,
   cover_image, developer, publisher, permission_proof, license_type, source_note, version, released_at,
   requirements, instructions, status, link_status, link_checked_at)
VALUES
  ('Neon Snake', 'neon-snake',
   'Retro-futuristic snake arena: eat timed golden fruit for combo multipliers, dodge rock walls, and burn energy to dash.',
   'Neon Snake reimagines the classic serpent with a luminous synthwave arena. Golden fruit appears on a timer — grab it fast to stack an exponential combo multiplier before it vanishes. Weave through procedurally placed rock walls, chain fruit streaks without hitting your own trail, and spend collected energy on a burst dash to escape tight corners. Built 100% in-house with procedural glow particles and WebAudio.',
   (SELECT id FROM gameverse.categories WHERE slug = 'action' LIMIT 1), ARRAY['Web'], 'play', 'original', 'neon-snake',
   '/covers/neon-snake.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Arrow keys / WASD / swipe to steer · Space / double-tap to dash · eat golden fruit before the timer runs out',
   'published', 'ok', now()),

  ('Quantum Fall', 'quantum-fall',
   'Tetris-inspired falling block puzzle with hold, ghost piece, wall kicks, 7-bag randomizer, and line-clear combos.',
   'Quantum Fall is GameVerse Studio''s premium stacker: a 10x20 matrix, true 7-bag randomizer, SRS-style wall-kick rotation, hold queue, and a translucent ghost piece for pixel-perfect drops. Chain Tetris clears, Tetrises, and back-to-back bonuses while the level curve accelerates. Hold with C or Shift, hard-drop with Up/Space, and clear lines in style with procedural burst effects — 100% original TypeScript.',
   (SELECT id FROM gameverse.categories WHERE slug = 'puzzle' LIMIT 1), ARRAY['Web'], 'play', 'original', 'quantum-fall',
   '/covers/quantum-fall.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   '← → move · ↑ / X rotate · Z counter-rotate · Space hard-drop · C hold · P pause',
   'published', 'ok', now()),

  ('Volt Hopper', 'volt-hopper',
   'One-button neon flyer: dodge energy gates, grab coins and shields, and chain combos against rising wind.',
   'Volt Hopper puts you in charge of a charged little bird with a single verb — flap. Thread the gaps between glowing energy gates, scoop coin arcs for combo points, and grab shield orbs that absorb one crash. A magnet pickup drags every coin straight to you while a violet vortex slows the world. The wind speeds up the longer you survive, so bank your shield for the late game. 100% original Canvas + WebAudio.',
   (SELECT id FROM gameverse.categories WHERE slug = 'action' LIMIT 1), ARRAY['Web'], 'play', 'original', 'volt-hopper',
   '/covers/volt-hopper.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Tap / click / Space / W / ↑ to flap · P to pause · collect ◆ shields and ✦ magnets',
   'published', 'ok', now()),

  ('Mine Sweep', 'mine-sweep',
   'Neon minesweeper with first-click safety, smart flood-open, long-press flags, and chain-clear multipliers.',
   'Mine Sweep dresses the timeless logic classic in electric synthwave. Your first click is always safe, right-click or long-press plants flags, and clicking a satisfied number chording-opens its neighborhood. Flood-clears build a chain multiplier up to x8, and every second you shave off the clock adds a clear-speed bonus. 12x9 with 14 mines — pure pattern recognition, zero luck after the opening move.',
   (SELECT id FROM gameverse.categories WHERE slug = 'puzzle' LIMIT 1), ARRAY['Web'], 'play', 'original', 'mine-sweep',
   '/covers/mine-sweep.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Left-click / tap to open · right-click or long-press to flag · click a number to chord-open',
   'published', 'ok', now()),

  ('Paddle Clash', 'paddle-clash',
   'Neon paddle sports with three modes: Classic first-to-5, endless Survival rally, and Target Break block smashing.',
   'Paddle Clash is GameVerse Studio''s competitive paddle arena. Classic mode races you to five goals against a reading AI whose reaction error grows with every rally. Survival mode gives you one life against an accelerating ball — how long can you keep the streak? Target Break swaps the opponent for a wall of armored blocks under a 75-second clock. Mouse or touch controls, procedural shockwaves, and synthesized impact audio throughout.',
   (SELECT id FROM gameverse.categories WHERE slug = 'action' LIMIT 1), ARRAY['Web'], 'play', 'original', 'paddle-clash',
   '/covers/paddle-clash.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Mouse / touch drag or W S / ↑ ↓ to move paddle · ← → pick mode · Space start',
   'published', 'ok', now())
ON CONFLICT (slug) DO NOTHING;

-- 2. Localized descriptions (games_i18n) for the 5 new titles
INSERT INTO gameverse.games_i18n (game_id, lang, description)
SELECT g.id, v.lang, v.description
FROM (VALUES
  ('neon-snake','ar','ثعبان النيون الكلاسيكي بروح حديثة: التهم الفاكهة الذهبية الموقوتة لمضاعفات الكومبو، تجنب جدران الصخر، وارتد بالطاقة عند الخطر.'),
  ('neon-snake','fr','Le serpent néon réinventé : dévorez les fruits dorés minutés pour des multiplicateurs, évitez les rochers et brûlez de l''énergie pour une ruée.'),
  ('neon-snake','es','La serpiente neón de toda la vida: devora fruta dorada con tiempo limitado para multiplicadores, esquiva rocas y usa energía para un dash.'),
  ('neon-snake','pt-BR','A cobra neon clássica reinventada: devore frutas douradas cronometradas para multiplicadores, desvie das rochas e gaste energia no dash.'),
  ('neon-snake','tr','Neon yılan klasik modern dokunuşla: zamanlı altın meyveler için çarpan, kaya duvarlarından kaçın ve enerjiyle hızlan.'),
  ('neon-snake','id','Ular neon klasik ber sentuhan modern: makan emas berwaktu untuk pengali, hindari batu, dan ledakkan energi untuk dash.'),

  ('quantum-fall','ar','لغمز السقوط المكعبات بأسلوب تيتريس: قطعة احتواء، قطعة شبح، دوران جدران، عشوائية 7-كيس، وكومبو خطوط.'),
  ('quantum-fall','fr','Falling-block puzzle premium : hold, pièce fantôme, wall-kicks, randomiseur 7-bag et combos de lignes.'),
  ('quantum-fall','es','Puzzle de bloques caídas premium: hold, pieza fantasma, wall kicks, aleatoriedad 7-bag y combos de líneas.'),
  ('quantum-fall','pt-BR','Quebra-cabeça de blocos premium: hold, peça fantasma, wall kicks, aleatoriedade 7-bag e combos de linhas.'),
  ('quantum-fall','tr','Premium düşen blok bulmacası: hold, hayalet parça, wall kick, 7-bag rastgelelik ve satır komboları.'),
  ('quantum-fall','id','Puzzle blok jatuh premium: hold, ghost piece, wall kick, randomisasi 7-bag, dan combo baris.'),

  ('volt-hopper','ar','طائر نيون بزر واحد: تفادِ بوابات الطاقة، اجمع العملات والدروع، واصنع كومبو ضد الرياح المتزايدة.'),
  ('volt-hopper','fr','Un seul bouton pour un oiseau néon : évitez les portails d''énergie, attrapez pièces et boucliers, enchaînez les combos.'),
  ('volt-hopper','es','Un botón, un pájaro neón: esquiva puertas de energía, recoge monedas y escudos, y encadena combos.'),
  ('volt-hopper','pt-BR','Um botão, um pássaro neon: desvie de portais de energia, pegue moedas e escudos, e encadeie combos.'),
  ('volt-hopper','tr','Tek tuşlu neon kuş: enerji kapılarından kaçın, madalyon ve kalkan topla, artan rüzgârda kombo kur.'),
  ('volt-hopper','id','Satu tombol, buruk neon: hindari gerbang energi, koin dan perisai, susun combo melawan angin.'),

  ('mine-sweep','ar','كلاسيك رمح المخلفات بتصميم نيون: نقرة أولى آمنة، علامات بالضغط الطويل، وسلاسل فتح حتى x8.'),
  ('mine-sweep','fr','Le démineur classique en néon : premier clic sûr, drapeaux au long-press, et chaînes d''ouverture jusqu''à x8.'),
  ('mine-sweep','es','El clásico buscaminas en neón: primer clic seguro, banderas con pulsación larga y cadenas de apertura hasta x8.'),
  ('mine-sweep','pt-BR','O clássico caça-minas em neon: primeiro clique seguro, bandeiras com toque longo e cadeias de abertura até x8.'),
  ('mine-sweep','tr','Neon klasik mayın tarlası: ilk tıklama güvenli, uzun basışla bayrak ve x8''e kadar açılış zincirleri.'),
  ('mine-sweep','id','Minesweeper neon klasik: klik pertama aman, bendera tekan-tahan, dan rantai buka hingga x8.'),

  ('paddle-clash','ar','رياضة مضارب نيون بثلاثة أنماط: كلاسيك حتى 5، بقاء بلا نهاية، وكسر الأهداف تحت ضغط الوقت.'),
  ('paddle-clash','fr','Sport de raquettes néon en 3 modes : Classique jusqu''à 5, Survival sans fin et Target Break minuté.'),
  ('paddle-clash','es','Deportes de paleta neón en 3 modos: Clásico hasta 5, Supervivencia infinita y Target Break cronometrado.'),
  ('paddle-clash','pt-BR','Esportes de raquete neon em 3 modos: Clássico até 5, Survival infinito e Target Break cronometrado.'),
  ('paddle-clash','tr','3 modlu neon raket sporu: Klasik 5''e kadar, Sonsuz Survival ve süreli Target Break.'),
  ('paddle-clash','id','Olahraga paddle neon 3 mode: Klasik hingga 5, Survival tanpa batas, dan Target Break berwaktu.')
) AS v(slug, lang, description)
JOIN gameverse.games g ON g.slug = v.slug
ON CONFLICT (game_id, lang) DO NOTHING;

-- 3. Feature two standouts in Editor's Picks
INSERT INTO gameverse.collection_items (collection_id, game_id, position, note)
SELECT c.id, g.id, v.pos, v.note
FROM (VALUES
  ('neon-snake', 11, 'Timed golden fruit, rock mazes and energy dashes — the definitive neon snake.'),
  ('quantum-fall', 12, 'Hold, ghost piece and 7-bag randomizer in a premium synthwave stacker.')
) AS v(slug, pos, note)
JOIN gameverse.collections c ON c.slug = 'editors-picks'
JOIN gameverse.games g ON g.slug = v.slug
ON CONFLICT (collection_id, game_id) DO NOTHING;
