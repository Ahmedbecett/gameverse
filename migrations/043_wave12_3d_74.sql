-- Wave 12: Three.js 3D originals — void-runner-3d, asteroid-drift-3d,
-- tower-blocks-3d. Idempotent: safe to re-run.

INSERT INTO public.games (
  slug, name, description, category, game_type, play_kind, engine,
  cover, platforms, status, link_status, featured
) VALUES
  ('void-runner-3d', 'Void Runner 3D',
   'True-3D neon lane runner built with Three.js: dodge red barriers across three lanes, jump for stars, and push your distance as the void accelerates.',
   'arcade', 'play', 'original', 'void-runner-3d', '/covers/void-runner-3d.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('asteroid-drift-3d', 'Asteroid Drift 3D',
   'Pilot a glowing ship through a WebGL asteroid field. Steer with arrows or drag, harvest gold cores, and survive ever-faster waves.',
   'arcade', 'play', 'original', 'asteroid-drift-3d', '/covers/asteroid-drift-3d.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('tower-blocks-3d', 'Tower Blocks 3D',
   'Drop sliding 3D blocks onto a rising tower. Perfect landings stack taller; overhang is sliced off. How high can you build?',
   'puzzle', 'play', 'original', 'tower-blocks-3d', '/covers/tower-blocks-3d.svg',
   ARRAY['Web'], 'published', 'ok', false)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.games_i18n (game_id, locale, name, description)
SELECT g.id, loc.locale, loc.name, loc.description
FROM public.games g
CROSS JOIN (VALUES
  ('void-runner-3d', 'ar', 'عدّاء الفراغ ثلاثي الأبعاد', 'عدّاء ممرات نيون ثلاثي الأبعاد بـ Three.js: تجنب الحواجز عبر ثلاثة ممرات والتقط النجوم.'),
  ('void-runner-3d', 'fr', 'Void Runner 3D', 'Runner 3D néon en trois couloirs avec Three.js : évite les barrières et attrape les étoiles.'),
  ('void-runner-3d', 'es', 'Void Runner 3D', 'Corredor 3D neón en tres carriles con Three.js: esquiva barreras y recoge estrellas.'),
  ('void-runner-3d', 'pt-BR', 'Void Runner 3D', 'Corredor 3D neon em três faixas com Three.js: desvie de barreiras e pegue estrelas.'),
  ('void-runner-3d', 'tr', 'Void Runner 3D', 'Three.js ile üç şeritli neon koşucu: engellerden kaç ve yıldızları topla.'),
  ('void-runner-3d', 'id', 'Void Runner 3D', 'Pelari neon 3D tiga lajur dengan Three.js: hindari rintangan dan ambil bintang.'),
  ('asteroid-drift-3d', 'ar', 'انجراف الكويكبات ثلاثي الأبعاد', 'قد السفينة عبر حقل كويكبات ثلاثي الأبعاد، اجمع الأنوية الذهبية، وصمد أمام الموجات.'),
  ('asteroid-drift-3d', 'fr', 'Asteroid Drift 3D', 'Pilote un vaisseau dans un champ d’astéroïdes 3D, récolte des noyaux d’or et survit aux vagues.'),
  ('asteroid-drift-3d', 'es', 'Asteroid Drift 3D', 'Pilota una nave por un campo de asteroides 3D, recoge núcleos de oro y sobrevive oleadas.'),
  ('asteroid-drift-3d', 'pt-BR', 'Asteroid Drift 3D', 'Pilote uma nave em um campo de asteroides 3D, colete núcleos de ouro e sobreviva às ondas.'),
  ('asteroid-drift-3d', 'tr', 'Asteroid Drift 3D', 'Three.js ile meteor tarlasında gemi sür, altın çekirdekleri topla ve dalgalara dayan.'),
  ('asteroid-drift-3d', 'id', 'Asteroid Drift 3D', 'Kendarai pesawat di ladang asteroid 3D, kumpulkan inti emas, dan bertahan dari gelombang.'),
  ('tower-blocks-3d', 'ar', 'أبراج البلوك ثلاثية الأبعاد', 'أسقط البلوكات المنزلقة على برج متصاعد. الهبوط المثالي يرفع البرج، والفائض يُقطع.'),
  ('tower-blocks-3d', 'fr', 'Tower Blocks 3D', 'Fais tomber des blocs 3D sur une tour croissante. Les atterrissages parfaits grandissent, le reste est coupé.'),
  ('tower-blocks-3d', 'es', 'Tower Blocks 3D', 'Suelta bloques 3D sobre una torre creciente. Los aterrissajes perfectos suben; el sobrante se corta.'),
  ('tower-blocks-3d', 'pt-BR', 'Tower Blocks 3D', 'Solte blocos 3D numa torre crescente. Aterrissagens perfeitas sobem; o excesso é cortado.'),
  ('tower-blocks-3d', 'tr', 'Tower Blocks 3d', 'Yükselen kuleye kayan 3D bloklar bırak. Mükemmel inişler kuleyi büyütür, fazlalık kesilir.'),
  ('tower-blocks-3d', 'id', 'Tower Blocks 3D', 'Jatuhkan balok 3D ke menara yang tumbuh. Mendarat sempurna menaikkan; kelebihan terpotong.')
) AS loc(slug, locale, name, description)
WHERE g.slug = loc.slug
ON CONFLICT (game_id, locale) DO NOTHING;

INSERT INTO public.editors_picks (game_id, position, reason)
SELECT g.id, v.pos, v.reason
FROM public.games g
CROSS JOIN (VALUES
  ('void-runner-3d', 29, 'True WebGL lane runner with neon depth'),
  ('tower-blocks-3d', 30, '3D stacking with slice-off physics')
) AS v(slug, pos, reason)
WHERE g.slug = v.slug
ON CONFLICT DO NOTHING;
