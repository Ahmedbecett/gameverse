-- Wave 14 original games — sky-stack-deluxe, circuit-logic,
-- pirate-plunder, maze-munch, rocket-ride. Idempotent.

INSERT INTO public.games (
  slug, name, description, category, game_type, play_kind, engine,
  cover, platforms, status, link_status, featured
) VALUES
  ('sky-stack-deluxe', 'Sky Stack Deluxe',
   'Auto-bounce across floating sky islands, grab gems, hit spring pads, and climb as high as your nerve allows.',
   'arcade', 'play', 'original', 'sky-stack-deluxe', '/covers/sky-stack-deluxe.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('circuit-logic', 'Circuit Logic',
   'Rotate wire tiles to power every bulb from the source. Six levels of electrical pathfinding with limited turns.',
   'puzzle', 'play', 'original', 'circuit-logic', '/covers/circuit-logic.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('pirate-plunder', 'Pirate Plunder',
   'Sail the neon sea, broadside enemy vessels, dodge return fire, and haul in golden treasure chests.',
   'action', 'play', 'original', 'pirate-plunder', '/covers/pirate-plunder.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('maze-munch', 'Maze Munch',
   'Classic maze chase: eat every dot, chomp power pellets to scare ghosts, and clear escalating levels.',
   'arcade', 'play', 'original', 'maze-munch', '/covers/maze-munch.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('rocket-ride', 'Rocket Ride',
   'Vertical canyon flyer — thrust through the gates, steer with intent, and snatch star canisters for fuel.',
   'arcade', 'play', 'original', 'rocket-ride', '/covers/rocket-ride.svg',
   ARRAY['Web'], 'published', 'ok', false)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.games_i18n (game_id, locale, name, description)
SELECT g.id, loc.locale, loc.name, loc.description
FROM public.games g
CROSS JOIN (VALUES
  ('sky-stack-deluxe', 'ar', 'تكديس السماء الفاخر', 'اقفز تلقائياً عبر جزر السماء، اجمع الجواهر، واضغط البستانات الزرقاء.'),
  ('sky-stack-deluxe', 'fr', 'Sky Stack Deluxe', 'Rebondis sur les îles flottantes, ramasse les gemmes et vise les ressorts.'),
  ('sky-stack-deluxe', 'es', 'Sky Stack Deluxe', 'Rebota por islas flotantes, recoge gemas y usa los muelles.'),
  ('sky-stack-deluxe', 'pt-BR', 'Sky Stack Deluxe', 'Quique nas ilhas flutuantes, colete gemas e use os molas.'),
  ('sky-stack-deluxe', 'tr', 'Sky Stack Deluxe', 'Uçan adalarda zıpla, mücevherleri topla ve yaylara bas.'),
  ('sky-stack-deluxe', 'id', 'Sky Stack Deluxe', 'Lompat di pulau melayang, kumpulkan permata, dan pakai pegas.'),
  ('circuit-logic', 'ar', 'منطق الدائرة', 'دوّر قطع الأسلاك لتشغيل كل مصابيح من المصدر. ستة مستويات.'),
  ('circuit-logic', 'fr', 'Circuit Logic', 'Fais pivoter les fils pour allumer toutes les ampoules. Six niveaux.'),
  ('circuit-logic', 'es', 'Lógica de Circuitos', 'Gira los cables para encender todos los focos. Seis niveles.'),
  ('circuit-logic', 'pt-BR', 'Lógica de Circuito', 'Gire os fios para ligar todas as lâmpadas. Seis fases.'),
  ('circuit-logic', 'tr', 'Devre Mantığı', 'Tüm ampulleri güçlendirmek için kabloları çevir. Altı seviye.'),
  ('circuit-logic', 'id', 'Logika Sirkuit', 'Putar kabel untuk menyalakan semua bohlam. Enam level.'),
  ('pirate-plunder', 'ar', 'غنائم القراصنة', 'أبحر في البحر النيوني، اضرب السفن المعادية، واجمع الصناديق الذهبية.'),
  ('pirate-plunder', 'fr', 'Pirate Plunder', 'Navigue sur la mer néon, canonne les ennemis et récupère les coffres.'),
  ('pirate-plunder', 'es', 'Botín Pirata', 'Navega por el mar neón, cañonea enemigos y recoge cofres dorados.'),
  ('pirate-plunder', 'pt-BR', 'Pilha Pirata', 'Navegue no mar neon, canhoneie inimigos e colete cofres de ouro.'),
  ('pirate-plunder', 'tr', 'Korsan Ganimeti', 'Neon denizde gez, düşmanları vur ve altın sandıkları topla.'),
  ('pirate-plunder', 'id', 'Jarahan Bajak Laut', 'Layar di laut neon, tembak musuh, dan kumpulkan peti emas.'),
  ('maze-munch', 'ar', 'مضغ المتاهة', 'كلاسيك مطاردة المتاهة: كل النقاط، وشرب حبات الطاقة تخيف الأشباح.'),
  ('maze-munch', 'fr', 'Maze Munch', 'Classique poursuite : mange toutes les pastilles et effraie les fantômes.'),
  ('maze-munch', 'es', 'Laberinto Glotón', 'Persecución clásica: come todos los puntos y asusta a los fantasmas.'),
  ('maze-munch', 'pt-BR', 'Labirinto Glutão', 'Perseguição clássica: coma os pontos e assuste os fantasmas.'),
  ('maze-munch', 'tr', 'Labirent Yiyici', 'Klasik labirent kovalamacası: noktaları ye, hayaletleri korkut.'),
  ('maze-munch', 'id', 'Labirin Rakus', 'Kejaran labirin klasik: makan semua titik dan takuti hantu.'),
  ('rocket-ride', 'ar', 'ركوب الصاروخ', 'طيران عمودي عبر الوديان: ادفع عبر البوابات والتقط علب الوقود.'),
  ('rocket-ride', 'fr', 'Rocket Ride', 'Vol vertical dans les canyons : traverse les portes et attrape les étoiles.'),
  ('rocket-ride', 'es', 'Viaje Cohete', 'Vuelo vertical por cañones: atraviesa puertas y recoge combustible.'),
  ('rocket-ride', 'pt-BR', 'Passeio Foguete', 'Voo vertical por câmeras: atravesse portas e pegue combustível.'),
  ('rocket-ride', 'tr', 'Roket Yolculuğu', 'Dikey kanyon uçuşu: kapılardan geç ve yakıt yıldızlarını topla.'),
  ('rocket-ride', 'id', 'Perjalanan Roket', 'Terbang vertikal di ngarai: lewati gerbang dan ambil bahan bakar.')
) AS loc(slug, locale, name, description)
WHERE g.slug = loc.slug
ON CONFLICT (game_id, locale) DO NOTHING;

INSERT INTO public.editors_picks (game_id, position, reason)
SELECT g.id, v.pos, v.reason
FROM public.games g
CROSS JOIN (VALUES
  ('maze-munch', 33, 'Polished maze chase with smart ghost AI'),
  ('rocket-ride', 34, 'Tight thrust physics through shrinking gates')
) AS v(slug, pos, reason)
WHERE g.slug = v.slug
ON CONFLICT DO NOTHING;
