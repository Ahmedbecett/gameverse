-- 040: Wave 9 Originals — 5 brand-new in-house HTML5 games (2026-12-07)
-- Deep Dive (sub runner), Memory Flux (pairs), Siege Archer (physics bow),
-- Snake Pit (arena snake), Star Lanes (lane dodger).
-- Fully idempotent: ON CONFLICT DO NOTHING everywhere.

INSERT INTO gameverse.games
  (title, slug, description, long_description, category_id, platforms, game_type, play_kind, engine,
   cover_image, developer, publisher, permission_proof, license_type, source_note, version, released_at,
   requirements, instructions, status, link_status, link_checked_at)
VALUES
  ('Deep Dive', 'deep-dive',
   'Submarine cave runner: buoyancy thrust through gates, collect research canisters, dodge naval mines.',
   'Deep Dive puts you behind the periscope of a research sub in a flooded alien cave system. Hold to rise, release to sink, thread the rocky gates for combo points, scoop golden canisters, and keep clear of pulsing contact mines. Hull plating absorbs three hits before the dive is over. Currents accelerate the deeper you push.',
   (SELECT id FROM gameverse.categories WHERE slug = 'adventure' LIMIT 1), ARRAY['Web'], 'play', 'original', 'deep-dive',
   '/covers/deep-dive.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Hold Space / tap to rise · Down / S to sink · collect canisters · avoid gates and mines',
   'published', 'ok', now()),

  ('Memory Flux', 'memory-flux',
   'Neon memory pairs: flip cards, match symbols, chain combos before the 75-second timer expires.',
   'Memory Flux is a synaptic matching game wrapped in synthwave chrome. Twelve symbol pairs scatter across a 6x4 grid — flip two cards per turn, chain matches for escalating combo points, and clear the board before the 75-second clock dies. Wrong flips reset your streak and cost precious time. Perfect recall earns a time bonus.',
   (SELECT id FROM gameverse.categories WHERE slug = 'puzzle' LIMIT 1), ARRAY['Web'], 'play', 'original', 'memory-flux',
   '/covers/memory-flux.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Tap cards to flip · match pairs for combo points · clear all 12 pairs before time runs out',
   'published', 'ok', now()),

  ('Siege Archer', 'siege-archer',
   'Physics archery siege: charge the bow, account for wind, demolish castles across six waves.',
   'Siege Archer is a ballistic demolition game. Hold to draw the bow, steer the arc, and factor in crosswind before releasing. Each castle wave tightens the arrow budget while siege units march your ram toward the walls. Topple every brick across six waves for the completion bonus — or run dry and watch the fortress stand.',
   (SELECT id FROM gameverse.categories WHERE slug = 'action' LIMIT 1), ARRAY['Web'], 'play', 'original', 'siege-archer',
   '/covers/siege-archer.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Hold Space / click to charge · aim with pointer or ↑ ↓ · mind the wind · 6 waves',
   'published', 'ok', now()),

  ('Snake Pit', 'snake-pit',
   'Arena snake with 3 lives: golden apples, poison traps, rising speed, and merciless pit walls.',
   'Snake Pit revives the classic with modern juice. Pit walls are lethal, self-collision costs a life, and the apple bag hides golden multipliers beside purple poison traps. Chain clean eats for combo bonuses while the tick rate accelerates. Three lives, one high-score chase, zero forgiveness at the edges.',
   (SELECT id FROM gameverse.categories WHERE slug = 'action' LIMIT 1), ARRAY['Web'], 'play', 'original', 'snake-pit',
   '/covers/snake-pit.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Arrows / WASD / tap direction · walls and self kill · gold = big points · poison hurts',
   'published', 'ok', now()),

  ('Star Lanes', 'star-lanes',
   'High-speed lane dodger: switch lanes around debris and gates, harvest star fuel, chase distance score.',
   'Star Lanes is a pure-reflex corridor run. Four neon lanes stretch to infinity while rocks and energy gates scream toward you at rising speed. Snap between lanes to dodge, sweep star pickups for combo fuel, and protect your three-hit hull. Every second alive multiplies the score — hesitation is the only way to lose it all.',
   (SELECT id FROM gameverse.categories WHERE slug = 'action' LIMIT 1), ARRAY['Web'], 'play', 'original', 'star-lanes',
   '/covers/star-lanes.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   '← → / A D / tap lane to dodge · collect stars · 3 fuel · speed keeps rising',
   'published', 'ok', now())
ON CONFLICT (slug) DO NOTHING;

INSERT INTO gameverse.games_i18n (game_id, lang, description)
SELECT g.id, v.lang, v.description
FROM (VALUES
  ('deep-dive','ar','غواصة كهوف: اصعد بالدفع، اجمع العينات، وتجنّب الألغام البحرية.'),
  ('deep-dive','fr','Plongée en caverne : remontez, ramassez les échantillons et évitez les mines.'),
  ('deep-dive','es','Inmersión en cueva: asciende, recoge muestras y evita las minas.'),
  ('deep-dive','pt-BR','Mergulho em caverna: suba, colete amostras e evite minas.'),
  ('deep-dive','tr','Mağara dalışı: yüksel, örnek topla ve deniz mayınlarından kaç.'),
  ('deep-dive','id','Selam gua: naik, kumpulkan sampel, hindari laut ranjau.'),

  ('memory-flux','ar','أزواج الذاكرة النيون: اقلب البطاقات وطابق الرموز قبل انتهاء المؤقت.'),
  ('memory-flux','fr','Paires de mémoire néon : retournez les cartes et appariez avant la minuterie.'),
  ('memory-flux','es','Parejas de memoria neón: voltea cartas y haz parejas antes del cronómetro.'),
  ('memory-flux','pt-BR','Pares de memória neon: vire cartas e combine antes do cronômetro.'),
  ('memory-flux','tr','Neon hafıza eşleri: kartları çevir ve süre bitmeden eşleştir.'),
  ('memory-flux','id','Pasangan memori neon: balik kartu dan cocokkan sebelum waktu habis.'),

  ('siege-archer','ar','رماية الحصار الفيزيائية: شحن القوس، راعي الرياح، ودمّر القلاع عبر 6 موجات.'),
  ('siege-archer','fr','Tir à l''arc de siège : chargez, tenez compte du vent et détruisez les châteaux.'),
  ('siege-archer','es','Arco de asedio: carga, ten en cuenta el viento y demuele castillos.'),
  ('siege-archer','pt-BR','Arco de cerco: carregue, considere o vento e demole castelos.'),
  ('siege-archer','tr','Kuşatma okçusu: yayı ger, rüzgârı hesapla ve kaleleri yık.'),
  ('siege-archer','id','Busur pengepungan: tahan, perhatikan angin, bongkar benteng.'),

  ('snake-pit','ar','ثعبان الساحة ب3 أرواح: تفاح ذهبان، سموم، سرعة متزايدة، وجدران قاتلة.'),
  ('snake-pit','fr','Serpent d''arène 3 vies : pommes dorées, poisons, vitesse croissante et murs mortels.'),
  ('snake-pit','es','Serpiente de arena 3 vidas: manzanas doradas, veneno y velocidad creciente.'),
  ('snake-pit','pt-BR','Cobra de arena 3 vidas: maçãs douradas, veneno e velocidade crescente.'),
  ('snake-pit','tr','Arena yılanı 3 can: altın elmalar, zehir, artan hız ve ölümcül duvarlar.'),
  ('snake-pit','id','Ular arena 3 nyawa: apel emas, racun, kecepatan naik, dinding mematikan.'),

  ('star-lanes','ar','منافذ النجوم عالية السرعة: بدّل المسارات، اجمع وقود النجوم، وطارد النقطة.'),
  ('star-lanes','fr','Couloirs stellaires rapides : changez de voie, cueillez les étoiles et visez la distance.'),
  ('star-lanes','es','Carriles estelares rápidos: cambia de carril, recoge estrellas y persigue la distancia.'),
  ('star-lanes','pt-BR','Faixas estelares rápidas: mude de faixa, colete estrelas e perseguir distância.'),
  ('star-lanes','tr','Yıldız şeritleri hızlı: şerit değiştir, yıldız topla ve mesafeyi kovala.'),
  ('star-lanes','id','Lajur bintang cepat: pindah lajur, kumpulkan bintang, kejar jarak.') AS v(slug, lang, description)
JOIN gameverse.games g ON g.slug = v.slug
ON CONFLICT (game_id, lang) DO NOTHING;

INSERT INTO gameverse.collection_items (collection_id, game_id, position, note)
SELECT c.id, g.id, v.pos, v.note
FROM (VALUES
  ('snake-pit', 23, 'Three-life arena snake with gold/poison apples and accelerating ticks.'),
  ('siege-archer', 24, 'Ballistic bow demolition with wind, rams and a six-wave arrow budget.')
) AS v(slug, pos, note)
JOIN gameverse.collections c ON c.slug = 'editors-picks'
JOIN gameverse.games g ON g.slug = v.slug
ON CONFLICT (collection_id, game_id) DO NOTHING;
