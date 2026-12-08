-- Wave 17 original games — neon-racer, idol-island, frost-frenzy,
-- orbit-ops, dungeon-dash. Idempotent.

INSERT INTO public.games (
  slug, name, description, category, game_type, play_kind, engine,
  cover, platforms, status, link_status, featured
) VALUES
  ('neon-racer', 'Neon Racer',
   'Three-lane synthwave racer: dodge barriers, thread cars, hit rings for boost.',
   'racing', 'play', 'original', 'neon-racer', '/covers/neon-racer.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('idol-island', 'Idol Island',
   'Four-lane rhythm tapper with a rising BPM setlist — perfect the beat, build the combo.',
   'rhythm', 'play', 'original', 'idol-island', '/covers/idol-island.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('frost-frenzy', 'Frost Frenzy',
   'Aim and hurl snowballs at charging yetis before they smash the cabin. Waves escalate.',
   'action', 'play', 'original', 'frost-frenzy', '/covers/frost-frenzy.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('orbit-ops', 'Orbit Ops',
   'Slingshot probes around planets with gravity assists to collect every beacon in five sectors.',
   'puzzle', 'play', 'original', 'orbit-ops', '/covers/orbit-ops.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('dungeon-dash', 'Dungeon Dash',
   'Eight-room roguelite dash: clear slimes and bats, grab the key, reach the stairs.',
   'action', 'play', 'original', 'dungeon-dash', '/covers/dungeon-dash.svg',
   ARRAY['Web'], 'published', 'ok', false)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.games_i18n (game_id, locale, name, description)
SELECT g.id, loc.locale, loc.name, loc.description
FROM public.games g
CROSS JOIN (VALUES
  ('neon-racer', 'ar', 'سبّاك النيون', 'سباق ثلاثي المسارات: تجنب الحواجز وامسك الحلقات للتعزيز.'),
  ('neon-racer', 'fr', 'Neon Racer', 'Course néon à trois voies : évite les barrières, attrape les anneaux.'),
  ('neon-racer', 'es', 'Corredor Neón', 'Carril neón de tres vías: esquiva barreras y anillos de impulso.'),
  ('neon-racer', 'pt-BR', 'Corredor Neon', 'Corrida neon de três faixas: desvie barreiras e pegue anéis.'),
  ('neon-racer', 'tr', 'Neon Yarışçı', 'Üç şeritli neon yarışı: bariyerlerden kaç, halkaları topla.'),
  ('neon-racer', 'id', 'Balapan Neon', 'Balapan tiga lajur neon: hindari barisan dan ambil cincin.'),
  ('idol-island', 'ar', 'جزيرة الآيدول', 'نبض أربع مسارات بمقطع متدرج — أتقن الإيقاب وابنِ السلسلة.'),
  ('idol-island', 'fr', 'Idol Island', 'Rythme à quatre voies avec BPM croissant — enchaîne les combos.'),
  ('idol-island', 'es', 'Isla Ídolo', 'Ritmo de cuatro carriles con BPM creciente — encadena combos.'),
  ('idol-island', 'pt-BR', 'Ilha Ídolo', 'Ritmo de quatro faixas com BPM crescente — encadeie combos.'),
  ('idol-island', 'tr', 'İdol Adası', 'Artan BPM’li dört şeritli ritim — combo zinciri kur.'),
  ('idol-island', 'id', 'Pulau Idol', 'Irama empat lajur dengan BPM naik — susun combo.'),
  ('frost-frenzy', 'ar', 'جنون الصقيع', 'صوّب وارمِ كرات الثلج على المتوحشات قبل تحطيم الكابينة.'),
  ('frost-frenzy', 'fr', 'Frost Frenzy', 'Vise et lance des boules de neige contre les yétis.'),
  ('frost-frenzy', 'es', 'Frenesí Helado', 'Apunta y lanza bolas de nieve contra los yetis.'),
  ('frost-frenzy', 'pt-BR', 'Frenesi Gélido', 'Mire e jogue bolas de neige contra os ietis.'),
  ('frost-frenzy', 'tr', 'Donmuş Çılgınlık', 'Kar topları at, yietiler kabini yıkamasın.'),
  ('frost-frenzy', 'id', 'Kegilaan Beku', 'Bidik dan lempar bola salju ke arah yeti.'),
  ('orbit-ops', 'ar', 'عمليات المدار', 'انطلق بالمجسات حول الكواكب بمساعدة الجاذبية لجمع كل المنارات.'),
  ('orbit-ops', 'fr', 'Orbit Ops', 'Propulse les sondes avec l’assistance gravitationnelle.'),
  ('orbit-ops', 'es', 'Operaciones Orbitales', 'Lanza sondas con asistencia gravitatoria para recoger balizas.'),
  ('orbit-ops', 'pt-BR', 'Operações Orbitais', 'Lance sondas com assistência gravitacional para coletar balizas.'),
  ('orbit-ops', 'tr', 'Orbit Operasyonları', 'Yerçekimi yardımıyla prob fırlat, beaconları topla.'),
  ('orbit-ops', 'id', 'Operasi Orbit', 'Lancarkan prob dengan bantuan gravitasi untuk kumpulkan beacon.'),
  ('dungeon-dash', 'ar', 'عدو الزنزانة', 'ثمانية غرف: اقضِ على الوحوش، امسك المفتاح، واصعد الدراجات.'),
  ('dungeon-dash', 'fr', 'Dungeon Dash', 'Huit salles : nettoie les monstres, prends la clé, descends les escaliers.'),
  ('dungeon-dash', 'es', 'Embate Mazmorra', 'Ocho salas: limpia monstruos, coge la clave, sube escaleras.'),
  ('dungeon-dash', 'pt-BR', 'Investida Masmorra', 'Oito salas: limpe monstros, pegue a chave, suba escadas.'),
  ('dungeon-dash', 'tr', 'Zindan Koşusu', 'Sekiz oda: canavarları temizle, anahtarı al, merdivenlere çık.'),
  ('dungeon-dash', 'id', 'Serbu Dungeon', 'Delapan ruangan: habisi monster, ambil kunci, naiki tangga.')
) AS loc(slug, locale, name, description)
WHERE g.slug = loc.slug
ON CONFLICT (game_id, locale) DO NOTHING;

INSERT INTO public.editors_picks (game_id, position, reason)
SELECT g.id, v.pos, v.reason
FROM public.games g
CROSS JOIN (VALUES
  ('neon-racer', 39, 'Synthwave lane racer with ring boosts'),
  ('dungeon-dash', 40, 'Compact 8-room roguelite with key-and-stairs loop')
) AS v(slug, pos, reason)
WHERE g.slug = v.slug
ON CONFLICT DO NOTHING;
