-- Wave 16 original games — prism-plumber, cloud-hopper, robo-rescue,
-- candy-cascade, sub-siege. Idempotent.

INSERT INTO public.games (
  slug, name, description, category, game_type, play_kind, engine,
  cover, platforms, status, link_status, featured
) VALUES
  ('prism-plumber', 'Prism Plumber',
   'Rotate neon pipes so water flows from the source to every green outlet across six levels.',
   'puzzle', 'play', 'original', 'prism-plumber', '/covers/prism-plumber.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('cloud-hopper', 'Cloud Hopper',
   'One-button sky hopper: bounce between drifting clouds, catch sunbeams to heal, dodge storms.',
   'arcade', 'play', 'original', 'cloud-hopper', '/covers/cloud-hopper.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('robo-rescue', 'Robo Rescue',
   'Top-down escort: pick up stranded bots and ferry them to the portal before the clock dies.',
   'action', 'play', 'original', 'robo-rescue', '/covers/robo-rescue.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('candy-cascade', 'Candy Cascade',
   'Swap adjacent candies to match three or more. Cascades, combos, 25 moves, target 3000.',
   'puzzle', 'play', 'original', 'candy-cascade', '/covers/candy-cascade.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('sub-siege', 'Sub Siege',
   'Deep-sea sub shooter: torpedo mines and squid drones, rescue divers before they swim away.',
   'action', 'play', 'original', 'sub-siege', '/covers/sub-siege.svg',
   ARRAY['Web'], 'published', 'ok', false)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.games_i18n (game_id, locale, name, description)
SELECT g.id, loc.locale, loc.name, loc.description
FROM public.games g
CROSS JOIN (VALUES
  ('prism-plumber', 'ar', 'سبّاك البريزم', 'دوّر الأنابيب النيونية ليجري الماء من المصدر إلى كل مخرج أخضر.'),
  ('prism-plumber', 'fr', 'Prism Plumber', 'Fais pivoter les tuyaux pour acheminer l’eau vers chaque sortie.'),
  ('prism-plumber', 'es', 'Fontanero Prisma', 'Gira las tuberías para llevar agua a cada salida verde.'),
  ('prism-plumber', 'pt-BR', 'Encanador Prisma', 'Gire os canos para levar água a cada saída verde.'),
  ('prism-plumber', 'tr', 'Prizma Tesisatçı', 'Boruları çevir, suyu her yeşil çıkışa ulaştır.'),
  ('prism-plumber', 'id', 'Tukang Prisma', 'Putar pipa agar air mengalir ke semua outlet hijau.'),
  ('cloud-hopper', 'ar', 'قفّال السحب', 'قفّال سماء بزر واحد: اقفز بين السحب، امسك أشعة الشمس، وتجنّب العاصفة.'),
  ('cloud-hopper', 'fr', 'Cloud Hopper', 'Saut d’un bouton entre les nuages : attrape le soleil, évite la foudre.'),
  ('cloud-hopper', 'es', 'Saltador Nubes', 'Salta entre nubes con un botón: coge el sol y esquiva tormentas.'),
  ('cloud-hopper', 'pt-BR', 'Saltador Nuvem', 'Pulo de um botão entre nuvens: pegue o sol e desvie de tempestades.'),
  ('cloud-hopper', 'tr', 'Bulut Zıplayan', 'Tek tuşlu gökyüzü zıplaması: güneş al, fırtınadan kaç.'),
  ('cloud-hopper', 'id', 'Lompat Awan', 'Lompat satu tombol di antara awan: ambil matahari, hindari badai.'),
  ('robo-rescue', 'ar', 'إنقاذ الروبوت', 'إيقاظ علوي: التقط الروبوتات المهجورة وأوصلها إلى البوابة قبل انتهاء الوقت.'),
  ('robo-rescue', 'fr', 'Robo Rescue', 'Vue du dessus : récupère les robots et ramène-les au portail.'),
  ('robo-rescue', 'es', 'Rescate Robot', 'Vista cenital: recoge robots y llévalos al portal a tiempo.'),
  ('robo-rescue', 'pt-BR', 'Resgate Robô', 'Vista de cima: colete robôs e leve-os ao portal.'),
  ('robo-rescue', 'tr', 'Robot Kurtarma', 'Üstten görünüm: robotları topla ve portala yetiştir.'),
  ('robo-rescue', 'id', 'Penyelamatan Robot', 'Tampilan atas: kumpulkan robot dan bawa ke portal.'),
  ('candy-cascade', 'ar', 'شلال الحلوى', 'بدّل الحلوى المجاورة لتطابق ثلاثة أو أكثر. 25 نقلة، الهدف 3000.'),
  ('candy-cascade', 'fr', 'Candy Cascade', 'Échange les bonbons pour aligner 3+. 25 coups, cible 3000.'),
  ('candy-cascade', 'es', 'Cascada de Dulces', 'Intercambia dulces para alinear 3+. 25 movimientos, meta 3000.'),
  ('candy-cascade', 'pt-BR', 'Cascata de Doces', 'Troque doces para alinhar 3+. 25 lances, alvo 3000.'),
  ('candy-cascade', 'tr', 'Şeker Şelalesi', 'Şekerleri takas et, 3+ eşleştir. 25 hamle, hedef 3000.'),
  ('candy-cascade', 'id', 'Air Terjun Permen', 'Tukar permen untuk cocokkan 3+. 25 langkah, target 3000.'),
  ('sub-siege', 'ar', 'حصار الغواصة', 'قاد الغواصة في الأعماق: طوربيد الألغام والحبار، وأنقاذ الغواصين.'),
  ('sub-siege', 'fr', 'Sub Siege', 'Pilote le sous-marin : torpille les mines, secours les plongeurs.'),
  ('sub-siege', 'es', 'Asedio Submarino', 'Pilota el submarino: torpedea minas y rescata buzos.'),
  ('sub-siege', 'pt-BR', 'Cerco Submarino', 'Pilote o submarino: torpedeie minas e resgate mergulhadores.'),
  ('sub-siege', 'tr', 'Denizaltı Kuşatması', 'Denizaltıyı pilotaj et: mayınları vur, dalgıçları kurtar.'),
  ('sub-siege', 'id', 'Pengepungan Selam', 'Kendalikan kapal selam: torpedo ranjau dan selamatkan penyelam.')
) AS loc(slug, locale, name, description)
WHERE g.slug = loc.slug
ON CONFLICT (game_id, locale) DO NOTHING;

INSERT INTO public.editors_picks (game_id, position, reason)
SELECT g.id, v.pos, v.reason
FROM public.games g
CROSS JOIN (VALUES
  ('sub-siege', 37, 'Atmospheric deep-sea shooter with rescue twist'),
  ('candy-cascade', 38, 'Juicy match-3 with cascade multipliers')
) AS v(slug, pos, reason)
WHERE g.slug = v.slug
ON CONFLICT DO NOTHING;
