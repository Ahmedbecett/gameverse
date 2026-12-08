-- Wave 15 original games — lantern-light, dune-drifter, slot-royale,
-- hex-blast, avalanche-ace. Idempotent.

INSERT INTO public.games (
  slug, name, description, category, game_type, play_kind, engine,
  cover, platforms, status, link_status, featured
) VALUES
  ('lantern-light', 'Lantern Light',
   'Steer the lantern bearer through five dark floors to the green door — purple wisps drain your calm.',
   'puzzle', 'play', 'original', 'lantern-light', '/covers/lantern-light.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('dune-drifter', 'Dune Drifter',
   'Desert endless runner: jump cacti and sinkholes, grab water before thirst wins, collect gems.',
   'arcade', 'play', 'original', 'dune-drifter', '/covers/dune-drifter.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('slot-royale', 'Slot Royale',
   'Neon three-reel slot with virtual chips only — match sevens and suits for multiplied payouts.',
   'casual', 'play', 'original', 'slot-royale', '/covers/slot-royale.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('hex-blast', 'Hex Blast',
   'Swap adjacent hexes to match three or more colors. Chain cascades, 30 moves, target 2500.',
   'puzzle', 'play', 'original', 'hex-blast', '/covers/hex-blast.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('avalanche-ace', 'Avalanche Ace',
   'Ski the fall line: carve past rocks and trees, thread cyan gates, and build an unbroken streak.',
   'sports', 'play', 'original', 'avalanche-ace', '/covers/avalanche-ace.svg',
   ARRAY['Web'], 'published', 'ok', false)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.games_i18n (game_id, locale, name, description)
SELECT g.id, loc.locale, loc.name, loc.description
FROM public.games g
CROSS JOIN (VALUES
  ('lantern-light', 'ar', 'ضوء الفانوس', 'وجّه حامل الفانوس عبر خمسة طوابق مظلمة إلى الباب الأخضر.'),
  ('lantern-light', 'fr', 'Lantern Light', 'Guide le porteur de lanterne à travers cinq étages sombres.'),
  ('lantern-light', 'es', 'Luz de Farol', 'Guía al portador de farola por cinco plantas oscuras.'),
  ('lantern-light', 'pt-BR', 'Luz de Lampião', 'Conduza o portador de lampião por cinco andares escuros.'),
  ('lantern-light', 'tr', 'Fener Işığı', 'Fener taşıyıcısını beş karanlık kat boyunca yönlendir.'),
  ('lantern-light', 'id', 'Cahaya Lentera', 'Bimbing pembawa lentera melalui lima lantai gelap.'),
  ('dune-drifter', 'ar', 'ساير الكثبان', 'عداء صحراوي: اقفز فوق الصبار وتجنّب الحفر واجمع الماء.'),
  ('dune-drifter', 'fr', 'Dune Drifter', 'Course dans le désert : saute les cactus et attrape l’eau.'),
  ('dune-drifter', 'es', 'Deriva Dunas', 'Runner del desierto: salta cactus y recoge agua.'),
  ('dune-drifter', 'pt-BR', 'Deriva Dunas', 'Corrida no deserto: pule cactos e pegue água.'),
  ('dune-drifter', 'tr', 'Dün Sürükleyici', 'Çöl koşusu: kaktüslerden atla ve su topla.'),
  ('dune-drifter', 'id', 'Penjelajah Gurun', 'Lari gurun: lompati kaktus dan kumpulkan air.'),
  ('slot-royale', 'ar', 'رويال الأفاتار', 'أفاتار ثلاثي برقاي افتراضية فقط — طابق السباعات لمضاعفة الرصيد.'),
  ('slot-royale', 'fr', 'Slot Royale', 'Machine à sous néon avec jetons virtuels uniquement.'),
  ('slot-royale', 'es', 'Tragamonedas Royale', 'Tragamonedas neón con fichas virtuales únicamente.'),
  ('slot-royale', 'pt-BR', 'Caça-Níquel Royale', 'Caça-níquel neon apenas com fichas virtuais.'),
  ('slot-royale', 'tr', 'Slot Royale', 'Neon slot makinesi — sadece sanal çipler.'),
  ('slot-royale', 'id', 'Slot Royale', 'Mesin slot neon dengan chip virtual saja.'),
  ('hex-blast', 'ar', 'انفجار السداسي', 'بدّل السداسيات المتجاورة لتطابق ثلاثة أو أكثر. 30 نقلة.'),
  ('hex-blast', 'fr', 'Hex Blast', 'Échange les hexagones adjacents pour en aligner 3+. 30 coups.'),
  ('hex-blast', 'es', 'Hex Explosión', 'Intercambia hexágonos vecinos para alinear 3+. 30 movimientos.'),
  ('hex-blast', 'pt-BR', 'Hex Explosão', 'Troque hexágonos vizinhos para alinhar 3+. 30 lances.'),
  ('hex-blast', 'tr', 'Hex Patlaması', 'Komşu altıgenleri takas et, 3+ eşleştir. 30 hamle.'),
  ('hex-blast', 'id', 'Hex Ledakan', 'Tukar heksagon tetangga untuk cocokkan 3+. 30 langkah.'),
  ('avalanche-ace', 'ar', 'أسد الانهيار', 'انزلق على المنحدر، تجنب الصخور والأشجار، ومرّ من البوابات.'),
  ('avalanche-ace', 'fr', 'Avalanche Ace', 'Descends la piste, évite rochers et arbres, franchis les portes.'),
  ('avalanche-ace', 'es', 'As de Avalancha', 'Esquía cuesta abajo, esquiva rocosos y puertas.'),
  ('avalanche-ace', 'pt-BR', 'As da Avalanche', 'Esquie montante abaixo, desvie pedras e atravesse portões.'),
  ('avalanche-ace', 'tr', 'Çığ Ası', 'Yamaçtan kay, kayaları ve ağaçları geç, kapıları iple.'),
  ('avalanche-ace', 'id', 'Bintang Longsor', 'Ski menuruni lereng, hindari batu, dan lewati gerbang.')
) AS loc(slug, locale, name, description)
WHERE g.slug = loc.slug
ON CONFLICT (game_id, locale) DO NOTHING;

INSERT INTO public.editors_picks (game_id, position, reason)
SELECT g.id, v.pos, v.reason
FROM public.games g
CROSS JOIN (VALUES
  ('avalanche-ace', 35, 'Flow-state ski run with streak gates'),
  ('hex-blast', 36, 'Satisfying hex cascade matcher with combo scoring')
) AS v(slug, pos, reason)
WHERE g.slug = v.slug
ON CONFLICT DO NOTHING;
