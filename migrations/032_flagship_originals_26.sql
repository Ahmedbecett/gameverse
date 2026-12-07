-- 032: Flagship Originals Expansion (2026-12-04)
-- Adds 8 brand-new commercial-grade HTML5 originals built 100% in-house by GameVerse Studio,
-- upgrades meteor-catch to its 16:9 WebP cover, adds 6-locale descriptions (games_i18n),
-- and refreshes Editor's Picks so buyers & players discover the flagship titles immediately.
-- Fully idempotent (ON CONFLICT DO NOTHING / guarded old_path UPDATE).

-- 1. Upgrade Meteor Catch from legacy SVG to luxury 16:9 WebP key art
UPDATE gameverse.games AS g
SET cover_image = c.new_path, updated_at = now()
FROM (VALUES
  ('meteor-catch', '/covers/meteor-catch.svg', '/covers/meteor-catch.webp')
) AS c(slug, old_path, new_path)
WHERE g.slug = c.slug AND g.cover_image = c.old_path;

-- 2. Insert the 8 new GameVerse Studio Original HTML5 Games (bringing total Originals to 26)
INSERT INTO gameverse.games
  (title, slug, description, long_description, category_id, platforms, game_type, play_kind, engine,
   cover_image, developer, publisher, permission_proof, license_type, source_note, version, released_at,
   requirements, instructions, status, link_status, link_checked_at)
VALUES
  ('Prism Pop', 'prism-pop',
   'Luxury neon crystal bubble shooter with laser wall-bounce aiming, avalanche cluster drops, and multi-stage clears.',
   'Prism Pop is GameVerse Studio''s original hex-grid bubble shooter engineered for instant pick-up-and-play satisfaction on desktop and mobile. Aim with a live wall-bouncing laser sight, swap between your active and queued crystal orbs, and link three or more matching gems to shatter whole formations. Sever ceiling anchors to trigger high-scoring avalanche drops before the ceiling advances! 100% original TypeScript Canvas code and synthesized WebAudio.',
   (SELECT id FROM gameverse.categories WHERE slug = 'puzzle' LIMIT 1), ARRAY['Web'], 'play', 'original', 'prism-pop',
   '/covers/prism-pop.webp', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 WebP cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Aim with mouse/touch and click or release to shoot · C or click Swap slot to switch orb · ← / → + Space on keyboard',
   'published', 'ok', now()),

  ('Block Nova', 'block-nova',
   'Modern 8x8 neon block blast puzzle: drag or tap jewel polyominoes to vaporize full rows & columns with combo streaks.',
   'Block Nova reimagines the global 8x8 block-puzzle phenomenon with luminous beveled tiles, ghost-placement previews, simultaneous row-and-column supernova clears, and escalating streak multipliers. Drag pieces from the tray with automatic touch-lift offset or click directly onto the grid — plan all three shapes carefully so you never run out of space! Built 100% in-house with procedural particles and WebAudio.',
   (SELECT id FROM gameverse.categories WHERE slug = 'puzzle' LIMIT 1), ARRAY['Web'], 'play', 'original', 'block-nova',
   '/covers/block-nova.webp', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 WebP cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Drag blocks onto the 8x8 board (or press 1/2/3 and click a grid square) · clear full rows & columns for streak multipliers',
   'published', 'ok', now()),

  ('Royal Gambit', 'royal-gambit',
   'Grandmaster Chess vs AI with full FIDE rules, Alpha-Beta Minimax engine, 3 difficulty tiers, move hints, and undo.',
   'Royal Gambit brings full-featured tactical chess directly into the GameVerse browser arena. Every legal rule is enforced — check, checkmate, stalemate, kingside/queenside castling, en-passant captures, and automatic queen promotion — powered by an in-house Alpha-Beta Minimax engine with piece-square positional evaluation. Choose Club, Master, or Grandmaster AI strength to multiply your capture and checkmate score!',
   (SELECT id FROM gameverse.categories WHERE slug = 'strategy' LIMIT 1), ARRAY['Web'], 'play', 'original', 'royal-gambit',
   '/covers/royal-gambit.webp', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 WebP cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Click/tap any white piece to view legal moves, then click destination · choose Club / Master / GM AI · U to undo',
   'published', 'ok', now()),

  ('Solitaire Luxe', 'solitaire-luxe',
   'VIP Klondike Solitaire on royal emerald velvet with one-tap smart auto-move, smooth drag-and-drop, and undo.',
   'Solitaire Luxe delivers the timeless 7-column Klondike card classic dressed in emerald-and-gold studio polish. Tap any face-up card to automatically send it to the best foundation or tableau stack, or drag multi-card cascades smoothly across columns. Includes unlimited stock cycling, instant undo, foundation sparkle bursts, and high-score persistence.',
   (SELECT id FROM gameverse.categories WHERE slug = 'puzzle' LIMIT 1), ARRAY['Web'], 'play', 'original', 'solitaire-luxe',
   '/covers/solitaire-luxe.webp', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 WebP cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Tap any card to smart-move it automatically, or drag stacks between columns · click top-left deck to draw · U to undo',
   'published', 'ok', now()),

  ('Tokyo Drift Neon', 'tokyo-drift',
   'Midnight cyberpunk circuit drift racer with real slip-angle physics, glowing tire ribbons, combo multipliers, and NOS turbo.',
   'Tokyo Drift Neon puts you behind the wheel of a tuned cyber-coupe on a rain-slicked midnight circuit. Built on genuine 2D forward-vs-lateral slip-angle physics: throw the tail wide around hairpin apexes to bank huge drift combos up to x5, paint glowing cyan-and-crimson tire tracks across the asphalt, and ignite rechargeable NOS boost down the straights to beat the 3-lap clock!',
   (SELECT id FROM gameverse.categories WHERE slug = 'racing' LIMIT 1), ARRAY['Web'], 'play', 'original', 'tokyo-drift',
   '/covers/tokyo-drift.webp', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 WebP cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'WASD or Arrow keys to steer & throttle · Space / Shift for NOS boost · or touch/drag on track to steer',
   'published', 'ok', now()),

  ('Cyber Striker', 'cyber-striker',
   'High-voltage 1v1 neon arcade soccer: elastic stadium physics, power-shot shockwaves, dash tackles, and 75-second matches.',
   'Cyber Striker brings fast-paced 1v1 stadium football to GameVerse Originals. Outmaneuver a smart positioning AI across an illuminated emerald pitch, unleash shockwave power-shots off the posts, or trigger a burst dash to intercept counterattacks before the 75-second match clock expires. Every goal triggers stadium fireworks and stacks victory differential points!',
   (SELECT id FROM gameverse.categories WHERE slug = 'action' LIMIT 1), ARRAY['Web'], 'play', 'original', 'cyber-striker',
   '/covers/cyber-striker.webp', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 WebP cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'WASD or Arrows to move · Space / Enter for Power Kick or Dash · on touch screens drag to move & tap to kick',
   'published', 'ok', now()),

  ('Iron Vanguard', 'iron-vanguard',
   'Tactical sci-fi hover-tank arena combat with wall-ricochet plasma shells, destructible steel cover, and enemy waves.',
   'Iron Vanguard puts you in command of an independent-turret armored hover-tank inside a destructible steel combat zone. Bank plasma shells off arena walls to hit entrenched enemy snipers and juggernauts from unexpected angles, blast apart cover blocks, and collect armor repairs and Overdrive rapid-fire cores across escalating waves.',
   (SELECT id FROM gameverse.categories WHERE slug = 'action' LIMIT 1), ARRAY['Web'], 'play', 'original', 'iron-vanguard',
   '/covers/iron-vanguard.webp', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 WebP cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'WASD / Arrows to drive hull · aim with mouse/touch · Click or hold Space to fire ricochet shells',
   'published', 'ok', now()),

  ('Blade Blitz', 'blade-blitz',
   'High-speed neon katana reflex arcade: slice airborne energy prisms in multi-hit combos, trigger Hyper Frenzy, dodge void bombs!',
   'Blade Blitz tests pure arcade reflexes in a glowing cyber dojo. Sweep your plasma katana across arcing ruby, emerald, and sapphire prisms to cleave them cleanly in two! Chain 3+ slices in a single stroke for Blitz Combo bonuses, shatter rare Golden Cores to unleash a 5-second Hyper Frenzy prism shower, and never touch the spiked crimson Void Bombs.',
   (SELECT id FROM gameverse.categories WHERE slug = 'action' LIMIT 1), ARRAY['Web'], 'play', 'original', 'blade-blitz',
   '/covers/blade-blitz.webp', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 WebP cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Swipe or move mouse/finger across airborne prisms to slice · hit 3+ in one stroke for combos · avoid spiked Void Bombs!',
   'published', 'ok', now())
ON CONFLICT (slug) DO NOTHING;

-- 3. Multilingual descriptions for all 8 new games + Meteor Catch (AR, FR, ES, PT-BR, TR, ID)
INSERT INTO gameverse.games_i18n (game_id, lang, description)
SELECT g.id, v.lang, v.description
FROM (VALUES
  ('meteor-catch','ar','التقط النجوم المتساقطة بمركبتك الفضائية وتفادَ النيازك المشتعلة لبناء مضاعفات كومبو قياسية.'),
  ('meteor-catch','fr','Attrapez les étoiles filantes et esquivez les météores ardents dans un défi arcade spatial rapide.'),
  ('meteor-catch','es','Atrapa estrellas fugaces y esquiva meteoritos ardientes en un rápido desafío arcade espacial.'),
  ('meteor-catch','pt-BR','Capture estrelas cadentes e desvie de meteoros em chamas em um desafio espacial ágil.'),
  ('meteor-catch','tr','Hızlı uzay arcade mücadelesinde kayan yıldızları yakalayın ve yanan meteorlardan kaçın.'),
  ('meteor-catch','id','Tangkap bintang jatuh dan hindari meteor membara dalam tantangan arcade luar angkasa cepat.'),

  ('prism-pop','ar','لعبة تصويب فقاعات الكريستال النيونية مع ليزر ارتداد الجدران، إسقاط العناقيد المعلقة، ومراحل متصاعدة.'),
  ('prism-pop','fr','Bubble shooter cristal néon avec visée laser à rebond, avalanches de grappes et niveaux progressifs.'),
  ('prism-pop','es','Bubble shooter de cristales neón con mira láser de rebote, avalanchas y niveles progresivos.'),
  ('prism-pop','pt-BR','Bubble shooter de cristais neon com mira laser ricochete, avalanches e fases progressivas.'),
  ('prism-pop','tr','Duvar sekme lazerli, salkım çığ bonuslu ve çok aşamalı lüks neon kristal balon patlatma oyunu.'),
  ('prism-pop','id','Bubble shooter kristal neon mewah dengan bidikan laser pantul dinding dan bonus runtuhan.'),

  ('block-nova','ar','أحجية مكعبات نيون 8×8 حديثة: اسحب القطع لتفجير الصفوف والأعمدة الكاملة ومضاعفة نقاط السلسلة.'),
  ('block-nova','fr','Puzzle de blocs néon 8x8 : placez les pièces pour pulvériser lignes et colonnes avec multiplicateurs.'),
  ('block-nova','es','Puzzle de bloques neón 8x8: coloca piezas para vaporizar filas y columnas completas en combo.'),
  ('block-nova','pt-BR','Quebra-cabeça de blocos neon 8x8: encaixe peças para explodir linhas e colunas com combos.'),
  ('block-nova','tr','Modern 8x8 neon blok bulmacası: tam satır ve sütunları kombo serileriyle patlatın.'),
  ('block-nova','id','Puzzle blok neon 8x8 modern: seret balok untuk meledakkan baris dan kolom penuh dengan kombo.'),

  ('royal-gambit','ar','شطرنج احترافي ضد الذكاء الاصطناعي بقوانين FIDE الكاملة، محرك Minimax بثلاث مستويات صعوبة، وتراجع ذكي.'),
  ('royal-gambit','fr','Échecs Grand Maître contre IA avec règles FIDE complètes, moteur Minimax à 3 niveaux et annulation.'),
  ('royal-gambit','es','Ajedrez Gran Maestro contra IA con reglas FIDE completas, motor Minimax de 3 niveles y deshacer.'),
  ('royal-gambit','pt-BR','Xadrez Grande Mestre contra IA com regras FIDE completas, motor Minimax de 3 níveis e desfazer.'),
  ('royal-gambit','tr','Tam FIDE kuralları ve 3 zorluk seviyeli Minimax yapay zekâsıyla Büyükusta Satranç.'),
  ('royal-gambit','id','Catur Grandmaster lawan AI dengan aturan FIDE lengkap, mesin Minimax 3 tingkat, dan fitur undo.'),

  ('solitaire-luxe','ar','سوليتير كلوندايك الفاخرة على طاولة مخملية زمردية مع نقل ذكي بنقرة واحدة وسحب سلس وتراجع فوري.'),
  ('solitaire-luxe','fr','Solitaire Klondike VIP sur velours émeraude avec déplacement intelligent en un clic et annulation.'),
  ('solitaire-luxe','es','Solitario Klondike VIP sobre terciopelo esmeralda con movimiento inteligente de un toque y deshacer.'),
  ('solitaire-luxe','pt-BR','Paciência Klondike VIP em veludo esmeralda com movimento automático inteligente e desfazer.'),
  ('solitaire-luxe','tr','Zümrüt kadife masada tek dokunuşla akıllı hamle ve geri alma özellikli VIP Klondike Solitaire.'),
  ('solitaire-luxe','id','Klondike Solitaire VIP di atas meja beludru zamrud dengan langkah otomatis pintar satu ketukan.'),

  ('tokyo-drift','ar','سباق دريفت ليلي في شوارع طوكيو النيونية بفيزياء انزلاق حقيقية، مضاعفات الزوايا، وتيربو نيترو قابل للشحن.'),
  ('tokyo-drift','fr','Course de drift cyberpunk à Tokyo avec physique de glisse réelle, combos de dérapage et turbo NOS.'),
  ('tokyo-drift','es','Carreras de drift cyberpunk en Tokio con física de derrape real, multiplicadores y turbo NOS.'),
  ('tokyo-drift','pt-BR','Corrida de drift cyberpunk em Tóquio com física real de derrapagem, combos e turbo NOS.'),
  ('tokyo-drift','tr','Gerçek kayma fiziği, kombo çarpanları ve NOS turbolu gece yarısı Tokyo neon drift yarışı.'),
  ('tokyo-drift','id','Balap drift sirkuit cyberpunk Tokyo dengan fisika selip nyata, kombo drift, dan turbo NOS.'),

  ('cyber-striker','ar','كرة قدم أركيد نيون 1 ضد 1 عالية الحماس: تسديدات صاعقة، اندفاعات سريعة، ومباريات نارية في 75 ثانية.'),
  ('cyber-striker','fr','Football arcade néon 1v1 survolté : tirs surpuissants, sprints et matchs intenses de 75 secondes.'),
  ('cyber-striker','es','Fútbol arcade neón 1v1 de alto voltaje: disparos potentes, sprints y partidos de 75 segundos.'),
  ('cyber-striker','pt-BR','Futebol arcade neon 1v1 eletrizante: chutes potentes, arrancadas e partidas de 75 segundos.'),
  ('cyber-striker','tr','Yüksek gerilimli 1v1 neon arcade futbolu: şok dalgalı şutlar, deparlar ve 75 saniyelik maçlar.'),
  ('cyber-striker','id','Sepak bola arcade neon 1v1 bertegangan tinggi: tendangan gelombang kejut dan laga 75 detik.'),

  ('iron-vanguard','ar','معارك دبابات خيال علمي تكتيكية بقذائف بلازما مرتدة عن الجدران، حواجز قابلة للتدمير، وموجات أعداء متصاعدة.'),
  ('iron-vanguard','fr','Combat d''arène de chars sci-fi tactique avec obus plasma à ricochet et couvertures destructibles.'),
  ('iron-vanguard','es','Combate táctico de tanques sci-fi con proyectiles de rebote, cobertura destructible y oleadas.'),
  ('iron-vanguard','pt-BR','Combate tático de tanques sci-fi com tiros ricochete, cobertura destrutível e ondas inimigas.'),
  ('iron-vanguard','tr','Duvarlardan seken plazma mermileri ve yıkılabilir siperlerle taktiksel bilimkurgu tank arenası.'),
  ('iron-vanguard','id','Pertempuran arena tank sci-fi taktis dengan peluru plasma pantul dan barikade baja hancur.'),

  ('blade-blitz','ar','أركيد كاتانا النيون فائق السرعة: اقطع بلورات الطاقة في الهواء بسلاسل كومبو وتجنّب قنابل الفراغ الشائكة!'),
  ('blade-blitz','fr','Arcade réflexe au katana néon : tranchez les prismes en plein vol en combos et évitez les bombes !'),
  ('blade-blitz','es','Arcade de reflejos con katana neón: corta prismas en el aire en combos y esquiva las bombas.'),
  ('blade-blitz','pt-BR','Arcade de reflexos com katana neon: fatie prismas no ar em combos e evite as bombas espinhosas!'),
  ('blade-blitz','tr','Yüksek hızlı neon katana refleks oyunu: havadaki prizmaları kombolarla kesin, bombalardan kaçın!'),
  ('blade-blitz','id','Arcade refleks katana neon cepat: tebas prisma energi di udara dengan kombo dan hindari bom!')
) AS v(slug, lang, description)
JOIN gameverse.games g ON g.slug = v.slug
ON CONFLICT (game_id, lang) DO NOTHING;

-- 4. Feature flagship new Originals in Editor's Picks alongside classics
INSERT INTO gameverse.collection_items (collection_id, game_id, position, note)
SELECT c.id, g.id, v.pos, v.note
FROM (VALUES
  ('prism-pop',     7, 'Laser-aimed crystal bubble popping with satisfying ceiling-avalanche physics.'),
  ('royal-gambit',  8, 'Full FIDE chess powered by our in-house Alpha-Beta AI across three skill tiers.'),
  ('tokyo-drift',   9, 'Midnight slip-angle drifting with glowing tire ribbons and rechargeable NOS.'),
  ('block-nova',   10, 'Addictive 8x8 polyomino blasts with multi-line supernova streak multipliers.')
) AS v(slug, pos, note)
JOIN gameverse.collections c ON c.slug = 'editors-picks'
JOIN gameverse.games g ON g.slug = v.slug
ON CONFLICT (collection_id, game_id) DO NOTHING;
