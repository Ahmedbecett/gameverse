-- Wave 13 original games — rune-collect, tap-titan, hex-path,
-- blaster-bay, fruit-fall. Idempotent.

INSERT INTO public.games (
  slug, name, description, category, game_type, play_kind, engine,
  cover, platforms, status, link_status, featured
) VALUES
  ('rune-collect', 'Rune Collect',
   'Steer a magnetic cursor to gather gold runes while dodging purple curse orbs across escalating waves.',
   'arcade', 'play', 'original', 'rune-collect', '/covers/rune-collect.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('tap-titan', 'Tap Titan',
   'Boss-rush clicker: strike the glowing weak points before the slam meter fills. Three phases, three hearts.',
   'arcade', 'play', 'original', 'tap-titan', '/covers/tap-titan.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('hex-path', 'Hex Path',
   'Drag across same-color hexes from S to G. Eight levels of pathfinding with limited tries.',
   'puzzle', 'play', 'original', 'hex-path', '/covers/hex-path.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('blaster-bay', 'Blaster Bay',
   'Side-shooter with a charge shot: hold to power up, release to blast drones. Tanks take three hits.',
   'action', 'play', 'original', 'blaster-bay', '/covers/blaster-bay.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('fruit-fall', 'Fruit Fall',
   'Catch falling fruit in a woven basket and avoid the ✕ bombs. Combos grow with every clean catch.',
   'arcade', 'play', 'original', 'fruit-fall', '/covers/fruit-fall.svg',
   ARRAY['Web'], 'published', 'ok', false)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.games_i18n (game_id, locale, name, description)
SELECT g.id, loc.locale, loc.name, loc.description
FROM public.games g
CROSS JOIN (VALUES
  ('rune-collect', 'ar', 'جمع الرونز', 'وجّه المؤشر المغناطيسي لجمع رونز الذهبية وتجنب كرات اللعنة البنفسجية.'),
  ('rune-collect', 'fr', 'Rune Collect', 'Guide le curseur aimanté pour ramasser les runes d’or en évitant les orbes maudits.'),
  ('rune-collect', 'es', 'Recoge Runas', 'Guía el cursor magnético para recoger runas doradas y esquiva orbes malditos.'),
  ('rune-collect', 'pt-BR', 'Coleta de Runas', 'Manuseie o cursor magnético para coletar runas douradas e desviar de maldições.'),
  ('rune-collect', 'tr', 'Rün Toplama', 'Manyetik imleçle altın rünleri topla ve lanetli kürelerden kaçın.'),
  ('rune-collect', 'id', 'Kumpulkan Rune', 'Arahkan kursor magnetik untuk mengumpulkan rune emas dan hindari orb kutukan.'),
  ('tap-titan', 'ar', 'اضرب العملاق', 'نقر زراعي: اضرب نقاط الضعف المضيئة قبل امتلاء مقياس الصدم. ثلاث مراحل.'),
  ('tap-titan', 'fr', 'Tap Titan', 'Boss-rush au clic : frappe les points faibles avant la jauge de slam. Trois phases.'),
  ('tap-titan', 'es', 'Golpea al Titán', 'Clic-boss: golpea los puntos débiles antes de llenar la barra. Tres fases.'),
  ('tap-titan', 'pt-BR', 'Tap Titan', 'Chefe no clique: acerte os pontos fracos antes da barra encher. Três fases.'),
  ('tap-titan', 'tr', 'Titan Vur', 'Tıklama patronu: slam dolmadan zayıf noktaları vur. Üç faz.'),
  ('tap-titan', 'id', 'Ketuk Titan', 'Boss klik: pukul titik lemah sebelum meteran penuh. Tiga fase.'),
  ('hex-path', 'ar', 'مسار السداسي', 'اسحب عبر سداسيات اللون نفسه من S إلى G. ثمانية مستويات.'),
  ('hex-path', 'fr', 'Hex Path', 'Glisse sur les hexagones de même couleur de S à G. Huit niveaux.'),
  ('hex-path', 'es', 'Camino Hex', 'Arrastra por hexágonos del mismo color de S a G. Ocho niveles.'),
  ('hex-path', 'pt-BR', 'Caminho Hex', 'Arraste por hexágonos da mesma cor de S para G. Oito fases.'),
  ('hex-path', 'tr', 'Hex Yolu', 'Aynı renkli altıgenlerden S’den G’ye sürükle. Sekiz seviye.'),
  ('hex-path', 'id', 'Jalur Hex', 'Geser heksagon senilai warna dari S ke G. Delapan level.'),
  ('blaster-bay', 'ar', 'ميناء الطلائع', 'لقط جانبي بشحنة: اضغط مطولاً للشحن وأفلت للضرب. الدبابات تحتاج ثلاث ضربات.'),
  ('blaster-bay', 'fr', 'Blaster Bay', 'Shoot latéral à charge : maintiens pour charger, relâche pour tirer.'),
  ('blaster-bay', 'es', 'Bahía Blaster', 'Tiro lateral con carga: mantén pulsado y suelta para disparar.'),
  ('blaster-bay', 'pt-BR', 'Baía Blaster', 'Tiro lateral com carga: segure para carregar, solte para atirar.'),
  ('blaster-bay', 'tr', 'Blaster Körfezi', 'Şarjlı yan nişancı: basılı tut şarj et, bırak ateş et.'),
  ('blaster-bay', 'id', 'Pelabuhan Blaster', 'Tembak samping berpengisian: tahan untuk isi, lepas untuk tembak.'),
  ('fruit-fall', 'ar', 'سقوط الفواكه', 'اسكب السلة لالتقاط الفواكه وتجنب القنابل. السلسلة تكبر مع كل التقاط.'),
  ('fruit-fall', 'fr', 'Fruit Fall', 'Attrape les fruits au panier et évite les bombes. Les combos grandissent.'),
  ('fruit-fall', 'es', 'Caída de Frutas', 'Atrapa frutas con la cesta y esquiva las bombas. Los combos crecen.'),
  ('fruit-fall', 'pt-BR', 'Queda de Frutas', 'Pegue frutas na cesta e desvie das bombas. Combos crescem.'),
  ('fruit-fall', 'tr', 'Meyve Düşüşü', 'Sepetle meyveleri topla, bombalardan kaç. Seriler büyür.'),
  ('fruit-fall', 'id', 'Jatuh Buah', 'Tangkap buah dengan keranjang dan hindari bom. Combo bertambah.')
) AS loc(slug, locale, name, description)
WHERE g.slug = loc.slug
ON CONFLICT (game_id, locale) DO NOTHING;

INSERT INTO public.editors_picks (game_id, position, reason)
SELECT g.id, v.pos, v.reason
FROM public.games g
CROSS JOIN (VALUES
  ('tap-titan', 31, 'Three-phase boss clicker with slam pressure'),
  ('hex-path', 32, 'Elegant hex pathfinding that scales in tries')
) AS v(slug, pos, reason)
WHERE g.slug = v.slug
ON CONFLICT DO NOTHING;
