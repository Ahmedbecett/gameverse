-- 037: Wave 6 Originals — 5 brand-new in-house HTML5 games (2026-12-07)
-- Ice Break (physics puzzle), Rally Points (basketball arcade), Zombie Block
-- (lane survival shooter), Dots Link (color path puzzle), Astro Miner (mining arcade).
-- Fully idempotent: ON CONFLICT DO NOTHING everywhere.

INSERT INTO gameverse.games
  (title, slug, description, long_description, category_id, platforms, game_type, play_kind, engine,
   cover_image, developer, publisher, permission_proof, license_type, source_note, version, released_at,
   requirements, instructions, status, link_status, link_checked_at)
VALUES
  ('Ice Break', 'ice-break',
   'Aim-and-shatter physics puzzle: fire shards at ice blocks, splash neighbors, clear 5 levels.',
   'Ice Break is GameVerse Studio''s precision demolition puzzle. Line up each shot from the launcher, ricochet through crystalline blocks, and trigger splash damage that collapses whole clusters. Double-hit blocks need two connects, combo multipliers reward dense clusters, and five escalating layouts stand between you and the vault bonus. Limited shards force deliberate angles every level.',
   (SELECT id FROM gameverse.categories WHERE slug = 'puzzle' LIMIT 1), ARRAY['Web'], 'play', 'original', 'ice-break',
   '/covers/ice-break.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Aim with pointer / ← → · click or Space to fire · clear all blocks in 5 levels',
   'published', 'ok', now()),

  ('Rally Points', 'rally-points',
   'Basketball free-throw arcade: hold to charge, fight rim physics, chain streak multipliers over 10 shots.',
   'Rally Points puts you at the charity stripe under arena lights. Hold to fill the power meter, steer the arc with your pointer or arrow keys, and release — rim posts, backboard rebounds, and net swishes all simulated with arcade physics. Streak multipliers stack on consecutive makes, and an accuracy bonus closes every 10-shot round.',
   (SELECT id FROM gameverse.categories WHERE slug = 'action' LIMIT 1), ARRAY['Web'], 'play', 'original', 'rally-points',
   '/covers/rally-points.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Hold click / Space to charge · aim with pointer or ↑ ↓ · release to shoot · 10 shots',
   'published', 'ok', now()),

  ('Zombie Block', 'zombie-block',
   'Lane survival shooter: auto-fire pulse, reposition across 4 lanes, upgrade every 2 waves, endless horde.',
   'Zombie Block is a tight four-lane survival shooter. Your pulse cannon fires automatically — you control positioning, manual blasts, and the macro of when to bank upgrades. Every second wave grants a choice: more HP, faster fire, or heavier rounds. Hordes accelerate until the red gate falls. Score attack with wave-scaled difficulty and procedural gore bursts.',
   (SELECT id FROM gameverse.categories WHERE slug = 'action' LIMIT 1), ARRAY['Web'], 'play', 'original', 'zombie-block',
   '/covers/zombie-block.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   '↑ ↓ / W S / tap lane to move · Space / tap own lane for manual blast',
   'published', 'ok', now()),

  ('Dots Link', 'dots-link',
   'Color path puzzle: drag across matching dots, trigger gravity cascades, hit score targets in limited moves.',
   'Dots Link is a meditative yet strategic connect game. Drag across three or more same-color dots to clear them, watch the board fall into new chains, and chase cascade bonuses. Twenty-five moves per round against rising level targets — plan long paths for quadratic scoring, or play safe and bank short chains. Clean neon aesthetics with synthesized chime chords.',
   (SELECT id FROM gameverse.categories WHERE slug = 'puzzle' LIMIT 1), ARRAY['Web'], 'play', 'original', 'dots-link',
   '/covers/dots-link.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'Drag across 3+ same-color dots · release to clear · backtrack with reverse drag · hit the target',
   'published', 'ok', now()),

  ('Astro Miner', 'astro-miner',
   'Space mining arcade: thrust through asteroid fields, drill ore cores, dodge debris, beat the fuel clock.',
   'Astro Miner drops you into a live asteroid belt with a drilling rig and a dwindling fuel tank. Thrust toward floating rocks, hold position to bore out glowing ore cores, and rack up cargo before fuel runs out. Collision costs precious propellant — bank 15 ore to extract early, or push your luck for the fuel bonus. Full wrap-around physics with procedural thruster particles.',
   (SELECT id FROM gameverse.categories WHERE slug = 'adventure' LIMIT 1), ARRAY['Web'], 'play', 'original', 'astro-miner',
   '/covers/astro-miner.svg', 'Ahmed Becetti — GameVerse Studio', 'GameVerse',
   'In-house original — full ownership by GameVerse Studio', 'Original — GameVerse owned',
   'Original GameVerse engine and 16:9 SVG cover artwork; zero third-party runtime assets.',
   '1.0.0', now(), '',
   'WASD / arrows thrust · hold pointer toward a rock to drill · bank 15 ore or survive on fuel',
   'published', 'ok', now())
ON CONFLICT (slug) DO NOTHING;

INSERT INTO gameverse.games_i18n (game_id, lang, description)
SELECT g.id, v.lang, v.description
FROM (VALUES
  ('ice-break','ar','ألغاز تفجير الفيزياء: أطلق الشظايا على كتل الجليد واسحقها بسلسلة عبر 5 مستويات.'),
  ('ice-break','fr','Puzzle de démolition : visez les éclats sur la casse, provoquez des effets en chaîne sur 5 niveaux.'),
  ('ice-break','es','Puzzle de demolición: apunta los fragmentos al hielo, encadena destrozos en 5 niveles.'),
  ('ice-break','pt-BR','Puzzle de demolição: mire estilhaços no gelo, reações em cadeia em 5 fases.'),
  ('ice-break','tr','Yıkım bulmacası: parçacıkları buz bloklarına nişan al, 5 seviyede zincirleme kır.'),
  ('ice-break','id','Teka-tebi bongkar: bidik serpihan ke es, rantai hancur di 5 level.'),

  ('rally-points','ar','أركيد كرة السلة: اضغط لشحن القوة، واجه فيزياء السلة، واصنع سلسلة عبر 10 رميات.'),
  ('rally-points','fr','Arcade de lancers francs : chargez la puissance, gérez le panier et enchaînez sur 10 tirs.'),
  ('rally-points','es','Arcade de tiros libres: carga potencia, domina el aro y encadena en 10 tiros.'),
  ('rally-points','pt-BR','Arcade de lances livres: carregue a potência, domine o aro e encadeie em 10 arremessos.'),
  ('rally-points','tr','Serbest atış arcade: gücü doldur, potaya fizik uygula ve 10 atışta seri kur.'),
  ('rally-points','id','Arcade free-throw: isi daya, atur ring, dan susun streak di 10 tembakan.'),

  ('zombie-block','ar','بندقية النجاة بالمسارات: إطلاق تلقائي، تنقل بين 4 مسارات، ترقيات كل موجتين.'),
  ('zombie-block','fr','Survie en couloirs : tir auto, positionnement sur 4 voies, améliorations toutes les 2 vagues.'),
  ('zombie-block','es','Supervivencia en carriles: disparo auto, 4 carriles y mejoras cada 2 oleadas.'),
  ('zombie-block','pt-BR','Sobrevivência em faixas: tiro automático, 4 faixas e melhoras a cada 2 ondas.'),
  ('zombie-block','tr','Koridor hayatta kalma: otomatik ateş, 4 şerit ve her 2 dalgada yükseltme.'),
  ('zombie-block','id','Bertahan jalur: tembak otomatis, 4 lajur, upgrade tiap 2 gelombang.'),

  ('dots-link','ar','ألغاز مسارات الألوان: اسحب النقاط المتطابقة، فوّض الجاذبية، وحقق الهدف بالحركات المتبقية.'),
  ('dots-link','fr','Puzzle de points : reliez les couleurs, laissez la gravité faire et visez la cible.'),
  ('dots-link','es','Puzzle de puntos: une colores, deja actuar la gravedad y alcanza el objetivo.'),
  ('dots-link','pt-BR','Puzzle de pontos: ligue cores, use a gravidade e atinja a meta.'),
  ('dots-link','tr','Nokta bağlantı bulmacası: renkleri sürükle, yerçekimine bırak, hedefi tuttur.'),
  ('dots-link','id','Teka-tebi titik: seret warna, biarkan gravitasi, capai target.'),

  ('astro-miner','ar','تعدين الفضاء: انطلق بين الكويكبات، احفر النوى، وتجنّب الحطام قبل نفاد الوقود.'),
  ('astro-miner','fr','Mineur spatial : poussez parmi les astéroïdes, forez le minerai et évitez les débris.'),
  ('astro-miner','es','Minero espacial: impulsa entre asteroides, taladra mineral y esquiva escombros.'),
  ('astro-miner','pt-BR','Minero espacial: impulse entre asteroides, perfure minério e desvie de destroços.'),
  ('astro-miner','tr','Uzay madencisi: asteroitler arasında itiş, cevheri dela, enkazdan kaç.'),
  ('astro-miner','id','Penambang luar angkasa: dorong antar asteroid, bor bijih, hindari puing.') AS v(slug, lang, description)
JOIN gameverse.games g ON g.slug = v.slug
ON CONFLICT (game_id, lang) DO NOTHING;

INSERT INTO gameverse.collection_items (collection_id, game_id, position, note)
SELECT c.id, g.id, v.pos, v.note
FROM (VALUES
  ('dots-link', 17, 'Drag-chains with quadratic scoring and gravity cascades.'),
  ('astro-miner', 18, 'Wrap-around asteroid belt, drill cores, fuel management arcade.')
) AS v(slug, pos, note)
JOIN gameverse.collections c ON c.slug = 'editors-picks'
JOIN gameverse.games g ON g.slug = v.slug
ON CONFLICT (collection_id, game_id) DO NOTHING;
