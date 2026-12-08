-- 036: Wave 5 Originals — 5 brand-new in-house HTML5 games (2026-12-07)
-- Coral Drift (underwater glider), Glyph Forge (word puzzle), Turbo Rally
-- (top-down racer), Orb Defense (lane TD), Chess Tactics (puzzle trainer).
-- Fully idempotent: ON CONFLICT DO NOTHING everywhere.

INSERT INTO gameverse.games
  (title, slug, description, long_description, category_id, platforms, game_type, play_kind, engine,
   cover_image, developer, publisher, permission_proof, license_type, source_note, version, released_at,
   requirements, instructions, status, link_status, link_checked_at)
VALUES
  ('Coral Drift', 'coral-drift',
   'Underwater neon glider: slip through coral arches, collect pearls, dodge jellyfish, ride bubble currents.',
   'Coral Drift puts you in the fins of a luminous reef ray. Thread archways for combo points, scoop golden pearls, and avoid pulsing jellyfish — graze the surface zones to charge a bubble-current shield that absorbs one hit. Procedural coral, rising current speeds, and synthesized hydrophone audio make every dive feel alive. 100% original TypeScript Canvas.',
   (SELECT id FROM gameverse.categories WHERE slug = 'adventure' LIMIT 1), ARRAY['Web'], 'play', 'original', 'coral-drift',
   '/covers/coral-drift.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Tap / Space / ↑ to glide · collect pearls · avoid jellyfish · edge zones charge a shield',
   'published', 'ok', now()),

  ('Glyph Forge', 'glyph-forge',
   'Word-forge puzzle: tap rising letters to spell 3+ letter words before the forge overheats.',
   'Glyph Forge is GameVerse Studio''s spelling arcade. Weighted Scrabble letter tiles appear on an 8x4 grid — tap them (or type on your keyboard) to compose words, then hit Enter to forge. Valid words cool the forge and build combos; bad guesses raise the heat. A built-in 900+ word list keeps runs snappy, and five-word streaks unlock faster spawns. Pure lexical reflexes.',
   (SELECT id FROM gameverse.categories WHERE slug = 'puzzle' LIMIT 1), ARRAY['Web'], 'play', 'original', 'glyph-forge',
   '/covers/glyph-forge.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Tap letters or type · Enter forges the word · Backspace deletes · 3+ letter English words',
   'published', 'ok', now()),

  ('Turbo Rally', 'turbo-rally',
   'Top-down rally racer: procedural circuit, grip/drift physics, 3-lap races, boost pads, rival AI.',
   'Turbo Rally delivers arcade circuit racing from a bird''s-eye view. A procedurally perturbed oval demands throttle control — lift through hairpins, slam the yellow boost pads, and keep the car on the asphalt where grip doubles. Three laps against a pacing rival, live best-lap tracking, and a clear-time bonus reward clean driving. WASD or pointer steering, synthesized engine whine.',
   (SELECT id FROM gameverse.categories WHERE slug = 'racing' LIMIT 1), ARRAY['Web'], 'play', 'original', 'turbo-rally',
   '/covers/turbo-rally.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'WASD / arrows to drive · hold pointer to auto-drive · 3 laps · hit yellow boost pads',
   'published', 'ok', now()),

  ('Orb Defense', 'orb-defense',
   'Lane tower defense: build prism towers on sockets, upgrade between waves, survive 20 void-mite waves.',
   'Orb Defense is a compact but deep lane TD. Place crystalline prisms on glowing sockets, upgrade them to level 4, and hold the serpentine path against accelerating void-mite waves. Early-call bonuses reward aggressive macro, multi-kill combos stack score, and a tight economy forces build-vs-upgrade decisions every round. Ten curated sockets, fully procedural particles and WebAudio.',
   (SELECT id FROM gameverse.categories WHERE slug = 'strategy' LIMIT 1), ARRAY['Web'], 'play', 'original', 'orb-defense',
   '/covers/orb-defense.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Tap socket → BUILD / UPGRADE · Space starts next wave early · keys 1-9 select sockets',
   'published', 'ok', now()),

  ('Chess Tactics', 'chess-tactics',
   'Mate-in-1 and fork puzzle trainer: solve generated tactics with hints, streaks, and escalating difficulty.',
   'Chess Tactics is GameVerse Studio''s daily-brain trainer. Freshly generated mate-in-1, hanging-piece, and royal-fork puzzles appear on a clean 8x8 board. Find the only winning move to build streaks and score; five wrong answers end the run. Use the hint system when you are stuck — it costs the perfect bonus but keeps the streak alive. Ideal warm-up before Royal Gambit.',
   (SELECT id FROM gameverse.categories WHERE slug = 'strategy' LIMIT 1), ARRAY['Web'], 'play', 'original', 'chess-tactics',
   '/covers/chess-tactics.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Tap white piece then destination · H for hint · 5 wrong moves ends the run',
   'published', 'ok', now())
ON CONFLICT (slug) DO NOTHING;

INSERT INTO gameverse.games_i18n (game_id, lang, description)
SELECT g.id, v.lang, v.description
FROM (VALUES
  ('coral-drift','ar','زالق برمائي نيون: مرق بين أقواس الشعاب، اجمع اللؤلؤ، وتجنب قناديل البحر.'),
  ('coral-drift','fr','Planeur sous-marin néon : glissez entre les arches de corail, ramassez les perles et évitez les méduses.'),
  ('coral-drift','es','Planeador submarino neón: desliza por arcos de coral, recoge perlas y esquiva medusas.'),
  ('coral-drift','pt-BR','Planador submarino neon: deslize por arcos de coral, pegue pérolas e evite águas-vivas.'),
  ('coral-drift','tr','Sualtı neon planör: mercan kemerlerinden süzül, incileri topla, denizanalarından kaç.'),
  ('coral-drift','id','Glider bawah laut neon: selip di busur karang, kumpulkan mutiara, hindari ubur-ubur.'),

  ('glyph-forge','ar','ألغاز كلمات الميغان: انقر الحروف الصاعدة لتهجئ كلمات قبل احتراق الفرن.'),
  ('glyph-forge','fr','Puzzle de mots : tapez les lettres pour épeler avant que la forge ne surchauffe.'),
  ('glyph-forge','es','Puzzle de palabras: toca las letras para deletrear antes de que la forja se sobrecaliente.'),
  ('glyph-forge','pt-BR','Puzzle de palavras: toque nas letras para soletrar antes da forja superaquecer.'),
  ('glyph-forge','tr','Kelme bulmacası: harfleri dizip kelime kur, fırın ısınmadan bitir.'),
  ('glyph-forge','id','Teka-tebi kata: ketuk huruf untuk mengeja sebelum panas berlebih.'),

  ('turbo-rally','ar','سباق رالي علوي: مسار إجرائي، فيزياء انزلاق، 3 لفات، لوحات تعزيز، ومنافس AI.'),
  ('turbo-rally','fr','Rallye top-down : circuit procédural, physique de dérive, 3 tours, pads de boost et rival IA.'),
  ('turbo-rally','es','Rally cenital: circuito procedural, física de derrape, 3 vueltas, boost y rival IA.'),
  ('turbo-rally','pt-BR','Rally top-down: circuito procedural, física de derrapagem, 3 voltas, boost e rival IA.'),
  ('turbo-rally','tr','Üstten görünüm ralli: prosedürel pist, kayma fiziği, 3 tur, boost pedleri ve rakip AI.'),
  ('turbo-rally','id','Rally tampak atas: sirkuit prosedural, fisika drift, 3 lap, boost, dan rival AI.'),

  ('orb-defense','ar','دفاع أبراج المسارات: ابنِ أبراج البريسم، طوّرها، واصمد أمام 20 موجة.'),
  ('orb-defense','fr','TD de couloirs : posez des tours prisme, améliorez-les et tenez 20 vagues.'),
  ('orb-defense','es','TD de carrillos: coloca torres prisma, mejóralas y resiste 20 oleadas.'),
  ('orb-defense','pt-BR','TD de faixas: coloque torres prisma, melhore-as e resista 20 ondas.'),
  ('orb-defense','tr','Koridor kulesi savunması: prizma kule kur, geliştir ve 20 dalgaya dayan.'),
  ('orb-defense','id','TD jalur: pasang menara prisma, tingkatkan, dan tahan 20 gelombang.'),

  ('chess-tactics','ar','مدرب تكتيكات الشطرنج: حلل أحزان الكشوف والفرقة مع تلميحات وتتابع متزايد.'),
  ('chess-tactics','fr','Entraîneur de tactiques : résolvez mat en 1 et fourchettes avec indices et séries.'),
  ('chess-tactics','es','Entrenador de táctica: resuelve mates en 1 y horquillas con pistas y rachas.'),
  ('chess-tactics','pt-BR','Treinador de tática: resolva mate em 1 e garfos com dicas e sequências.'),
  ('chess-tactics','tr','Taktik antrenörü: 1 hamle mat ve çatal problemlerini ipuçlarıyla çöz.'),
  ('chess-tactics','id','Latihan taktik: selesaikan mat-in-1 dan fork dengan petunjuk dan streak.')
) AS v(slug, lang, description)
JOIN gameverse.games g ON g.slug = v.slug
ON CONFLICT (game_id, lang) DO NOTHING;

INSERT INTO gameverse.collection_items (collection_id, game_id, position, note)
SELECT c.id, g.id, v.pos, v.note
FROM (VALUES
  ('orb-defense', 15, 'Compact lane TD with 4-tier prism upgrades and early-call bonuses.'),
  ('glyph-forge', 16, 'Weighted letter tiles + 900-word list — spelling arcade under heat pressure.')
) AS v(slug, pos, note)
JOIN gameverse.collections c ON c.slug = 'editors-picks'
JOIN gameverse.games g ON g.slug = v.slug
ON CONFLICT (collection_id, game_id) DO NOTHING;
