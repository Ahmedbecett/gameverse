-- Wave 18 original games — brick-breaker, star-caster, bloom-battle,
-- word-wright, megalodon. Idempotent. Milestone: 104 registered engines.

INSERT INTO public.games (
  slug, name, description, category, game_type, play_kind, engine,
  cover, platforms, status, link_status, featured
) VALUES
  ('brick-breaker', 'Brick Breaker',
   'Angle-control paddle classic with power drops: wide paddle, triple ball, extra hearts.',
   'arcade', 'play', 'original', 'brick-breaker', '/covers/brick-breaker.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('star-caster', 'Star Caster',
   'Charge-and-cast fishing in space — hook drifting stars and reel them before tension snaps.',
   'casual', 'play', 'original', 'star-caster', '/covers/star-caster.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('bloom-battle', 'Bloom Battle',
   'Lane garden defense: sunflowers bank energy, pea shooters hold the line across eight waves.',
   'strategy', 'play', 'original', 'bloom-battle', '/covers/bloom-battle.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('word-wright', 'Word Wright',
   'Six-try five-letter daily-style guess with colour feedback and streak scoring.',
   'word', 'play', 'original', 'word-wright', '/covers/word-wright.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('megalodon', 'Megalodon',
   'Shark hunt: eat small fish to grow, dodge big fish and depth charges, rule the trench.',
   'action', 'play', 'original', 'megalodon', '/covers/megalodon.svg',
   ARRAY['Web'], 'published', 'ok', false)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.games_i18n (game_id, locale, name, description)
SELECT g.id, loc.locale, loc.name, loc.description
FROM public.games g
CROSS JOIN (VALUES
  ('brick-breaker', 'ar', 'كاسر الطوب', 'لعبة راكيت كلاسيكية بزوايا متغيرة مع إسقاطات قوة.'),
  ('brick-breaker', 'fr', 'Brick Breaker', 'Classique raquette avec angles et power-ups.'),
  ('brick-breaker', 'es', 'Rompe Ladrillos', 'Clásico de raqueta con ángulos y potenciadores.'),
  ('brick-breaker', 'pt-BR', 'Quebra-Tijolos', 'Clássico de raquete com ângulos e power-ups.'),
  ('brick-breaker', 'tr', 'Tuğla Kırıcı', 'Açı kontrollü raket klasiği ve güç düşüşleri.'),
  ('brick-breaker', 'id', 'Pemecah Bata', 'Klasik bet dengan sudut dan power-up.'),
  ('star-caster', 'ar', 'صيّاد النجوم', 'اصطد النجوم الطائرة في الفضاء قبل انقطاع الشد.'),
  ('star-caster', 'fr', 'Star Caster', 'Pêche spatiale : happe les étoiles avant la rupture.'),
  ('star-caster', 'es', 'Cazador de Estrellas', 'Pesca espacial: engancha estrellas antes de que se rompa.'),
  ('star-caster', 'pt-BR', 'Pescador de Estrelas', 'Pesca espacial: fisgue estrelas antes da tensão romper.'),
  ('star-caster', 'tr', 'Yıldız Oltacı', 'Uzayda yıldızları tut, gerilim kopmadan çek.'),
  ('star-caster', 'id', 'Pancing Bintang', 'Memancing luar angkasa: kail bintang sebelum tegangan putus.'),
  ('bloom-battle', 'ar', 'معركة الزهور', 'دفاع حدائق: زهور الشمس تخزن الطاقة والبازاز يصون الخط.'),
  ('bloom-battle', 'fr', 'Bloom Battle', 'Défense de jardin : tournesols et tireurs sur cinq voies.'),
  ('bloom-battle', 'es', 'Batalla Floral', 'Defensa de jardín: girasoles y tiradores en carriles.'),
  ('bloom-battle', 'pt-BR', 'Batalha Floral', 'Defesa de jardim: girassóis e atiradores em faixas.'),
  ('bloom-battle', 'tr', 'Çiçek Savaşı', 'Bahçe savunması: ayçiçekleri ve bezelye nişancıları.'),
  ('bloom-battle', 'id', 'Perang Bunga', 'Pertamanan: bunga matahari dan penembak kacang.'),
  ('word-wright', 'ar', 'كاتب الكلمات', 'خماسية بست محاولات وتلوين التغذية الراجعة وسلاسل الرد.'),
  ('word-wright', 'fr', 'Word Wright', 'Cinq lettres, six essais, retours colorés et séries.'),
  ('word-wright', 'es', 'Word Wright', 'Cinco letras, seis intentos, color codificado y rachas.'),
  ('word-wright', 'pt-BR', 'Word Wright', 'Cinco letras, seis tentativas, cores e sequências.'),
  ('word-wright', 'tr', 'Kelime Ustası', 'Beş harf, altı deneme, renkli geri bildirim ve seri.'),
  ('word-wright', 'id', 'Jago Kata', 'Lima huruf, enam tebakan, warna umpan balik, dan streak.'),
  ('megalodon', 'ar', 'ميغالودون', 'صيد القرش: كل السمك الصغير لتكبر، وتجنب الأكبر والقنابل.'),
  ('megalodon', 'fr', 'Megalodon', 'Chasse au requin : mange le petit poisson et évite les charges.'),
  ('megalodon', 'es', 'Tiburón Gigante', 'Caza de tiburón: come peces pequeños y esquiva cargas.'),
  ('megalodon', 'pt-BR', 'Megalodonte', 'Caça de tubarão: coma peixes pequenos e desvie cargas.'),
  ('megalodon', 'tr', 'Megalodon', 'Köpekbalığı avı: küçük balıklarla büyü, derinlik bombalarından kaç.'),
  ('megalodon', 'id', 'Hiu Raksasa', 'Berburu hiu: makan ikan kecil untuk tumbuh, hindari bom.')
) AS loc(slug, locale, name, description)
WHERE g.slug = loc.slug
ON CONFLICT (game_id, locale) DO NOTHING;

INSERT INTO public.editors_picks (game_id, position, reason)
SELECT g.id, v.pos, v.reason
FROM public.games g
CROSS JOIN (VALUES
  ('bloom-battle', 41, 'Lane defense with economy and eight escalating waves'),
  ('word-wright', 42, 'Daily-style word guess with streak bonuses')
) AS v(slug, pos, reason)
WHERE g.slug = v.slug
ON CONFLICT DO NOTHING;
