-- 035: Wave 4 Originals — 5 brand-new in-house HTML5 games (2026-12-07)
-- Neon Runner (endless runner), Mole Mayhem (whack arcade), Beat Drop (rhythm),
-- Labyrinth Escape (maze puzzle), Sky Stack (precision stacker).
-- Fully idempotent: ON CONFLICT DO NOTHING everywhere.

INSERT INTO gameverse.games
  (title, slug, description, long_description, category_id, platforms, game_type, play_kind, engine,
   cover_image, developer, publisher, permission_proof, license_type, source_note, version, released_at,
   requirements, instructions, status, link_status, link_checked_at)
VALUES
  ('Neon Runner', 'neon-runner',
   'Endless neon runner: jump laser gates, slide under drones, chain near-miss combos at rising speed.',
   'Neon Runner throws you into a synthwave city that never slows down. Sprint along the light-line while obstacle patterns escalate — low blocks demand jumps, hanging lasers demand slides, and hovering drones force split-second reads. Collect energy cells to bank combo points, chase near-miss streaks, and see how far your reflexes carry you before the city wins. 100% original TypeScript Canvas and WebAudio.',
   (SELECT id FROM gameverse.categories WHERE slug = 'action' LIMIT 1), ARRAY['Web'], 'play', 'original', 'neon-runner',
   '/covers/neon-runner.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Space / tap top to jump · Down / tap bottom to slide · P to pause',
   'published', 'ok', now()),

  ('Mole Mayhem', 'mole-mayhem',
   'Fast neon whack arcade: gold moles for big points, bombs to avoid, combo streaks across 9 burrows.',
   'Mole Mayhem is a high-voltage twist on the classic whack game. Nine glowing burrows spit out normal moles, golden jackpots, and volatile bombs on an accelerating spawn curve. Build combo multipliers by chaining hits without a miss — but eight empty swings end the run. Wave pressure rises every 18 seconds. Pure reflexes, pure score attack, 100% in-house.',
   (SELECT id FROM gameverse.categories WHERE slug = 'action' LIMIT 1), ARRAY['Web'], 'play', 'original', 'mole-mayhem',
   '/covers/mole-mayhem.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Tap a burrow or press keys 1-9 · gold moles = big points · avoid bombs · 8 misses ends the run',
   'published', 'ok', now()),

  ('Beat Drop', 'beat-drop',
   'Procedural neon rhythm game: four lanes, perfect/good timing windows, streak bonuses, rising BPM.',
   'Beat Drop generates its own setlist — a 60-second procedural track that tightens from 118 to nearly 150 BPM. Hit notes on the glowing bar with D F J K or the arrow keys for Perfect and Good judgments, stack streak multipliers, and survive the denser second half. Miss twenty and the track cuts out; clear it to bank a clear-time bonus. 100% original audio-visual engine.',
   (SELECT id FROM gameverse.categories WHERE slug = 'action' LIMIT 1), ARRAY['Web'], 'play', 'original', 'beat-drop',
   '/covers/beat-drop.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'D F J K or ← ↓ ↑ → to hit lanes · tap lanes on mobile · clear the 60s track',
   'published', 'ok', now()),

  ('Labyrinth Escape', 'labyrinth-escape',
   'Procedural neon maze: grab the key, dodge patrolling sentries, and escape before the timer burns out.',
   'Labyrinth Escape builds a fresh recursive-backtracker maze every run, then braids loops so no path is trivial. Snatch the golden key, reach the neon exit gate, and weave around red sentries that patrol with accelerating tempo. Each escape deepens the maze and tightens the clock — score rewards speed, keys, and level progression. 100% original TypeScript.',
   (SELECT id FROM gameverse.categories WHERE slug = 'puzzle' LIMIT 1), ARRAY['Web'], 'play', 'original', 'labyrinth-escape',
   '/covers/labyrinth-escape.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Arrows / WASD / tap adjacent cell to move · grab the key · reach the exit before time runs out',
   'published', 'ok', now()),

  ('Sky Stack', 'sky-stack',
   'Precision tower stacker: drop moving slabs, slice overhangs, and chain perfect lands into the clouds.',
   'Sky Stack is GameVerse Studio''s meditative-yet-brutal stacking challenge. Guide each glowing slab over the tower and drop — perfect alignment grows your combo and keeps the platform wide, while sloppy drops slice the overhang away until the margin is pixel-thin. Rising wind speeds the swing, camera climbs with your tower, and one clean miss ends the run. 100% in-house.',
   (SELECT id FROM gameverse.categories WHERE slug = 'puzzle' LIMIT 1), ARRAY['Web'], 'play', 'original', 'sky-stack',
   '/covers/sky-stack.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Space / tap to drop · land perfectly for combo · one miss ends the run',
   'published', 'ok', now())
ON CONFLICT (slug) DO NOTHING;

INSERT INTO gameverse.games_i18n (game_id, lang, description)
SELECT g.id, v.lang, v.description
FROM (VALUES
  ('neon-runner','ar','عداء لا نهائي في مدينة نيون: اقفز فوق الليزرز، انزلق تحت الطائرات، واصنع كومبو السرعة القصوى.'),
  ('neon-runner','fr','Runner néon infini : sautez les lasers, glissez sous les drones et enchaînez les combos de frôlement.'),
  ('neon-runner','es','Runner neón infinito: salta láseres, deslízate bajo drones y encadena combos de casi-choque.'),
  ('neon-runner','pt-BR','Runner neon infinito: pule lasers, deslize sob drones e encadeie combos de quase-choque.'),
  ('neon-runner','tr','Sonsuz neon koşucu: lazerlerden zıpla, dronelerin altından kay ve combo zincirleri kur.'),
  ('neon-runner','id','Pelari neon tak berujung: lompati laser, selip di bawah drone, dan susun combo.'),

  ('mole-mayhem','ar','أركيد ضرب الخُلد السريع: ذهب للنقاط العالية، قنابل تجنبها، وكومبو عبر 9 أوكار.'),
  ('mole-mayhem','fr','Arcade de frappe rapide : taupes dorées, bombes à éviter et combos sur 9 terriers.'),
  ('mole-mayhem','es','Arcade de golpes rápido: topos dorados, bombas que evitar y combos en 9 madrigueras.'),
  ('mole-mayhem','pt-BR','Arcade de marteladas rápido: touros dourados, bombas e combos em 9 tocas.'),
  ('mole-mayhem','tr','Hızlı neon kazma arcade: altın köstebekler, bombalar ve 9 yuvada kombo.'),
  ('mole-mayhem','id','Arcade pukul cepat: emas, bom, dan kombo di 9 lubang.'),

  ('beat-drop','ar','لعبة إيقاع نيون إجرائية: 4 مسارات، توقيت مثالي/جيد، مكافآت تتابع، وBPM متزايد.'),
  ('beat-drop','fr','Jeu de rythme néon procédural : 4 voix, fenêtres parfaits/bonnes, bonus de série, BPM croissant.'),
  ('beat-drop','es','Ritmo neón procedural: 4 carriles, ventanas perfectas/buenas, bonus de racha y BPM creciente.'),
  ('beat-drop','pt-BR','Ritmo neon procedural: 4 faixas, janelas perfeitas/boas, bônus de streak e BPM crescente.'),
  ('beat-drop','tr','Prosedürel neon ritim: 4 şerit, mükemmel/iyi pencereler, seri bonusları, artan BPM.'),
  ('beat-drop','id','Ritme neon prosedural: 4 lajur, jendela perfect/good, bonus streak, BPM naik.'),

  ('labyrinth-escape','ar','متاهة نيون إجرائية: اجمع المفتاح، تجنب الحراس الدورية، واهرب قبل نفاد الوقت.'),
  ('labyrinth-escape','fr','Labyrinthe néon procédural : prenez la clé, évitez les sentinelles et échappez-vous avant le chrono.'),
  ('labyrinth-escape','es','Laberinto neón procedural: coge la clave, esquiva centinelas y escapa antes del tiempo.'),
  ('labyrinth-escape','pt-BR','Labirinto neon procedural: pegue a chave, desvie dos sentinelas e escape antes do tempo.'),
  ('labyrinth-escape','tr','Prosedürel neon labirent: anahtarı al, nöbetçilerden kaç ve süre bitmeden çık.'),
  ('labyrinth-escape','id','Labirin neon prosedural: ambil kunci, hindari penjaga, dan kabur sebelum waktu habis.'),

  ('sky-stack','ar','متراكم برج دقة: أسقط الألواح المتحركة، اقطع الزوائد، واصنع كومبو الأسطح المثالية.'),
  ('sky-stack','fr','Stacker de précision : lavez les dalles mobiles, trimez le débord et enchaînez les parfaits.'),
  ('sky-stack','es','Apilador de precisión: suelta losas móviles, recorta el sobrante y encadena perfectos.'),
  ('sky-stack','pt-BR','Empilhador de precisão: solte lajes móveis, corte o excesso e encadeie perfeitos.'),
  ('sky-stack','tr','Hassas istifleyici: hareketli blokları bırak, taşan kısmı kes ve mükemmel zincirler kur.'),
  ('sky-stack','id','Stacker presisi: jatuhkan slab bergerak, potong kelebihan, dan susun perfect.')
) AS v(slug, lang, description)
JOIN gameverse.games g ON g.slug = v.slug
ON CONFLICT (game_id, lang) DO NOTHING;

INSERT INTO gameverse.collection_items (collection_id, game_id, position, note)
SELECT c.id, g.id, v.pos, v.note
FROM (VALUES
  ('neon-runner', 13, 'Synthwave sprint with lasers, drones and near-miss combo banking.'),
  ('beat-drop', 14, 'Generates its own 60-second setlist that tightens to 150 BPM.')
) AS v(slug, pos, note)
JOIN gameverse.collections c ON c.slug = 'editors-picks'
JOIN gameverse.games g ON g.slug = v.slug
ON CONFLICT (collection_id, game_id) DO NOTHING;
