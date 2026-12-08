-- 038: Wave 7 Originals — 5 brand-new in-house HTML5 games (2026-12-07)
-- Fruit Slicer (swipe arcade), Tower King (archer defense), Hex Bonds (hex match),
-- Phantom Heist (stealth puzzle), Cookie Click (idle clicker).
-- Fully idempotent: ON CONFLICT DO NOTHING everywhere.

INSERT INTO gameverse.games
  (title, slug, description, long_description, category_id, platforms, game_type, play_kind, engine,
   cover_image, developer, publisher, permission_proof, license_type, source_note, version, released_at,
   requirements, instructions, status, link_status, link_checked_at)
VALUES
  ('Fruit Slicer', 'fruit-slicer',
   'Swipe arcade: slice flying fruit on drag paths, chain multi-slices, and never touch the bombs.',
   'Fruit Slicer is GameVerse Studio''s blade-reflex challenge. Fruit arcs out of the garden under gravity while your finger leaves a glowing trail — clip several in one stroke for combo points. Bombs hide among the melons: one touch ends the run. Three misses and the round is over. Wave pressure rises every 12 seconds with denser volleys.',
   (SELECT id FROM gameverse.categories WHERE slug = 'action' LIMIT 1), ARRAY['Web'], 'play', 'original', 'fruit-slicer',
   '/covers/fruit-slicer.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Drag across fruit to slice · avoid bombs · chain multi-slices for combo · 3 misses ends the run',
   'published', 'ok', now()),

  ('Tower King', 'tower-king',
   'Castle archer defense: auto-aim bow, hold-to-charge power shots, gold upgrades against goblin waves.',
   'Tower King puts a master archer on your castle ramparts. Shots auto-fire at the nearest goblin — hold to charge a devastating power arrow, steer the arc with pointer or keys, and spend gold between waves on attack, fire-rate, or wall repairs. Waves scale hard after round 10. One broken wall ends the reign.',
   (SELECT id FROM gameverse.categories WHERE slug = 'strategy' LIMIT 1), ARRAY['Web'], 'play', 'original', 'tower-king',
   '/covers/tower-king.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Hold Space / click to charge · aim with pointer or ↑ ↓ · B dmg · R rate · H heal wall',
   'published', 'ok', now()),

  ('Hex Bonds', 'hex-bonds',
   'Hex-tile match puzzle: swap neighbors to link 3+, cascade gravity, chase level score targets.',
   'Hex Bonds reimagines tile-matching on a glowing honeycomb. Swap adjacent hexes to build runs of three or more, watch gravity drop new tiles into cascades, and multiply every chain. Twenty-two moves per round against rising level targets — long hex lines pay quadratic rewards, so plan two steps ahead. Clean synthwave palette with chime chords on every cascade.',
   (SELECT id FROM gameverse.categories WHERE slug = 'puzzle' LIMIT 1), ARRAY['Web'], 'play', 'original', 'hex-bonds',
   '/covers/hex-bonds.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Tap two adjacent hexes to swap · match 3+ · hit the target before moves run out',
   'published', 'ok', now()),

  ('Phantom Heist', 'phantom-heist',
   'Stealth grid puzzler: sneak past rotating guard cones, loot the vault, reach the cyan exit.',
   'Phantom Heist is a turn-based stealth score attack. Each step moves your phantom one cell while guards patrol and sweep glowing vision cones through the corridors. Snatch gold caches on the way to the cyan exit — clear all loot for a completion bonus across six escalating floors. Three detections and the job is blown. Procedural mazes every level.',
   (SELECT id FROM gameverse.categories WHERE slug = 'adventure' LIMIT 1), ARRAY['Web'], 'play', 'original', 'phantom-heist',
   '/covers/phantom-heist.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Arrows / WASD / tap adjacent cell · grab all loot · reach cyan exit · 3 alerts = caught',
   'published', 'ok', now()),

  ('Cookie Click', 'cookie-click',
   'Idle clicker: bake cookies, buy five producer tiers, combo clicks, and prestige past one million.',
   'Cookie Click is a full idle economy in one canvas. Click the golden cookie for combo-boosted gains, invest in Cursors through Portals for passive CPS, and push toward the one-million prestige reset that permanently multiplies every future run by 1.25. Producer costs scale 15% per purchase — classic exponential tension with synthesized chime feedback.',
   (SELECT id FROM gameverse.categories WHERE slug = 'sandbox' LIMIT 1), ARRAY['Web'], 'play', 'original', 'cookie-click',
   '/covers/cookie-click.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Click cookie / Space · buy producers with 1-5 · prestige auto-triggers at 1M cookies',
   'published', 'ok', now())
ON CONFLICT (slug) DO NOTHING;

INSERT INTO gameverse.games_i18n (game_id, lang, description)
SELECT g.id, v.lang, v.description
FROM (VALUES
  ('fruit-slicer','ar','أركيد السحب: اقطع الفواكه الطائرة، اصنع كومبو، ولا تلمس القنابل أبدًا.'),
  ('fruit-slicer','fr','Arcade de lame : tranchez les fruits en plein vol, enchaînez et évitez les bombes.'),
  ('fruit-slicer','es','Arcade de cuchilla: corta frutas voladoras, encadena y nunca toques las bombas.'),
  ('fruit-slicer','pt-BR','Arcade de faca: corte frutas voando, encadeie e nunca toque nas bombas.'),
  ('fruit-slicer','tr','Swipe arcade: uçan meyveleri kes, kombo kur ve asla bombalara dokunma.'),
  ('fruit-slicer','id','Arcade bilah: belah buah terbang, susun combo, jangan sentuh bom.'),

  ('tower-king','ar','دفاع رامح القلعة: قوس تصويب تلقائي، طلقات مشحونة، وترقيات ذهب ضد موجات.'),
  ('tower-king','fr','Défense de château : arc auto-visé, tirs chargés, améliorations en or contre les vagues.'),
  ('tower-king','es','Defensa de castillo: arco auto-apuntado, disparos cargados y mejoras de oro.'),
  ('tower-king','pt-BR','Defesa de castelo: arco auto-mirado, tiros carregados e melhorias de ouro.'),
  ('tower-king','tr','Kale savunması: otomatik nişanlı yay, şarjlı atışlar ve altın geliştirmeleri.'),
  ('tower-king','id','Pertahanan kastil: busur auto-aim, tembakan tahan, upgrade emas.'),

  ('hex-bonds','ar','ألغاز بلاط سداسي: بدّل المجاورين لربط 3+، سلسلة الجاذبية، وأهداف النقاط.'),
  ('hex-bonds','fr','Puzzle hexagonal : échangez pour aligner 3+, cascadez la gravité et visez la cible.'),
  ('hex-bonds','es','Puzzle hexagonal: intercambia para alinear 3+, encadena gravedad y metas de puntos.'),
  ('hex-bonds','pt-BR','Puzzle hexagonal: troque para alinhar 3+, cascata de gravidade e metas.'),
  ('hex-bonds','tr','Altıgen bulmaca: komşuları değiştir, yerçekimiyle zincirle, hedefi tuttur.'),
  ('hex-bonds','id','Teka-tebi heksagonal: tukar untuk selaraskan 3+, cascade gravitasi, target skor.'),

  ('phantom-heist','ar','ألغاز تسلل شبكي: تسلل متجاوز أضواء الحراس، اجمع الكنز، واهرب عبر6 طوابق.'),
  ('phantom-heist','fr','Stealth en grille : évitez les cônes de garde, butinez et rejoignez la sortie cyan.'),
  ('phantom-heist','es','Sigilo en rejilla: esquiva conos de guardias, saquea y llega a la salida cian.'),
  ('phantom-heist','pt-BR','Furtivo em grade: evite cones de guardas, saque e alcance a saída ciano.'),
  ('phantom-heist','tr','Izgara gizliliği: nöbetçi konilerinden kaç, ganimet topla ve cyan çıkışa ulaş.'),
  ('phantom-heist','id','Siluman grid: hindari kerucut penjaga, rampas, dan capai exit cyan.'),

  ('cookie-click','ar','كليك خامل: اخبز البسكويت، اشترٍ المنتجين، وارتقِ بعد مليون.'),
  ('cookie-click','fr','Clicker idle : cuisez des cookies, achetez des producteurs et prestige à 1M.'),
  ('cookie-click','es','Clicador idle: hornea galletas, compra productores y prestigia a 1M.'),
  ('cookie-click','pt-BR','Clicador idle: asse biscoitos, compre produtores e prestige a 1M.'),
  ('cookie-click','tr','Boşta tıklayıcı: kurabiye pişir, üreticiler al ve 1M''de prestij yap.'),
  ('cookie-click','id','Klik idle: panggang kue, beli produser, dan prestige di 1M.') AS v(slug, lang, description)
JOIN gameverse.games g ON g.slug = v.slug
ON CONFLICT (game_id, lang) DO NOTHING;

INSERT INTO gameverse.collection_items (collection_id, game_id, position, note)
SELECT c.id, g.id, v.pos, v.note
FROM (VALUES
  ('phantom-heist', 19, 'Turn-based stealth through procedural mazes and rotating guard cones.'),
  ('cookie-click', 20, 'Full idle economy with 5 producer tiers and prestige multipliers.')
) AS v(slug, pos, note)
JOIN gameverse.collections c ON c.slug = 'editors-picks'
JOIN gameverse.games g ON g.slug = v.slug
ON CONFLICT (collection_id, game_id) DO NOTHING;
