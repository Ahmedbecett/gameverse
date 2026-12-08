-- Wave 19 original games — rail-runner, tap-temple, lava-leap,
-- space-trader, pinball-punk. Idempotent.

INSERT INTO public.games (
  slug, name, description, category, game_type, play_kind, engine,
  cover, platforms, status, link_status, featured
) VALUES
  ('rail-runner', 'Rail Runner',
   'Three-rail subway dodge: jump barriers, slide under signs, sweep coins before the train wins.',
   'arcade', 'play', 'original', 'rail-runner', '/covers/rail-runner.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('tap-temple', 'Tap Temple',
   'Strike the rune when the marker hits the gold zone — perfect timing grows the streak.',
   'casual', 'play', 'original', 'tap-temple', '/covers/tap-temple.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('lava-leap', 'Lava Leap',
   'Climb crumbling platforms above a rising magma sea. Boost pads help; lava never forgives.',
   'arcade', 'play', 'original', 'lava-leap', '/covers/lava-leap.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('space-trader', 'Space Trader',
   'Buy low at one world, sell high at another, blast pirates on the way to ₡2000.',
   'strategy', 'play', 'original', 'space-trader', '/covers/space-trader.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('pinball-punk', 'Pinball Punk',
   'Neon pinball with bumpers, drop targets, plunger charge, and a multiball payoff.',
   'arcade', 'play', 'original', 'pinball-punk', '/covers/pinball-punk.svg',
   ARRAY['Web'], 'published', 'ok', false)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.games_i18n (game_id, locale, name, description)
SELECT g.id, loc.locale, loc.name, loc.description
FROM public.games g
CROSS JOIN (VALUES
  ('rail-runner', 'ar', 'عدّاء السكك', 'ثلاث سكك مترو: اقفز فوق الحواجز وانزلق تحت اللافتات.'),
  ('rail-runner', 'fr', 'Rail Runner', 'Trois rails de métro : saute les barrières, glisse sous les panneaux.'),
  ('rail-runner', 'es', 'Corredor de Rieles', 'Tres vías de metro: salta barreras y deslízate bajo carteles.'),
  ('rail-runner', 'pt-BR', 'Corredor Trilhos', 'Três trilhos de metrô: pule barreiras e deslize sob placas.'),
  ('rail-runner', 'tr', 'Ray Koşucusu', 'Üç raylı metro: bariyerlerden atla, tabelaların altından kay.'),
  ('rail-runner', 'id', 'Pelari Rel', 'Tiga rel kereta: lompati barisan dan selip di bawah papan.'),
  ('tap-temple', 'ar', 'معبد النقر', 'اضرب الرمز عندما يصطف المؤشر مع المنطقة الذهبية.'),
  ('tap-temple', 'fr', 'Tap Temple', 'Frappe la rune quand le marqueur atteint la zone dorée.'),
  ('tap-temple', 'es', 'Templo del Toque', 'Golpea la runa cuando el marcador entra en la zona dorada.'),
  ('tap-temple', 'pt-BR', 'Templo do Toque', 'Acerte a runa quando o marcador entra na zona dourada.'),
  ('tap-temple', 'tr', 'Tap Tapınağı', 'İşaretçi altın bölgeye değince mührü vur.'),
  ('tap-temple', 'id', 'Candi Ketuk', 'Pukul rune saat penanda masuk zona emas.'),
  ('lava-leap', 'ar', 'قفزة الحمم', 'اصعد فوق منصات متفتتة وحمم صاعدة. المساعدات خضراء.'),
  ('lava-leap', 'fr', 'Lava Leap', 'Grimpe sur des plateformes au-dessus de la lave montante.'),
  ('lava-leap', 'es', 'Salto de Lava', 'Escala plataformas sobre lava ascendente.'),
  ('lava-leap', 'pt-BR', 'Salto de Lava', 'Escale plataformas sobre lava subindo.'),
  ('lava-leap', 'tr', 'Lava Sıçrayışı', 'Yükselen lavın üzerindeki platformlara tırman.'),
  ('lava-leap', 'id', 'Lompat Lava', 'Panjat platform di atas lava yang naik.'),
  ('space-trader', 'ar', 'تاجر الفضاء', 'اشترِ رخيص وبع غالي، واضرب القراصنة في طريقك إلى 2000.'),
  ('space-trader', 'fr', 'Space Trader', 'Achète bon marché, vends cher, écarte les pirates — 2000 ₡.'),
  ('space-trader', 'es', 'Comercio Espacial', 'Compra barato, vende caro, esquiva piratas — 2000 ₡.'),
  ('space-trader', 'pt-BR', 'Comerciante Espacial', 'Compre barato, venda caro, desvie piratas — 2000 ₡.'),
  ('space-trader', 'tr', 'Uzay Tüccarı', 'Ucuza al pahalı sat, korsanlardan kaç — ₡2000.'),
  ('space-trader', 'id', 'Pedagang Luar Angkasa', 'Beli murah jual mahal, hindari bajak laut — ₡2000.'),
  ('pinball-punk', 'ar', 'بينغ بول بانك', 'بينغ بول نيوني: صوادق، أهداف، وميض متعدد الكرات.'),
  ('pinball-punk', 'fr', 'Pinball Punk', 'Flipper néon : bumpers, cibles et multiball.'),
  ('pinball-punk', 'es', 'Pinball Punk', 'Pinball neón: topes, dianas y multibola.'),
  ('pinball-punk', 'pt-BR', 'Pinball Punk', 'Pinball neon: bumpers, alvos e multibola.'),
  ('pinball-punk', 'tr', 'Pinball Punk', 'Neon flipper: tamponlar, hedefler ve çoklu top.'),
  ('pinball-punk', 'id', 'Pinball Punk', 'Pinball neon: bumper, target, dan multibola.')
) AS loc(slug, locale, name, description)
WHERE g.slug = loc.slug
ON CONFLICT (game_id, locale) DO NOTHING;

INSERT INTO public.editors_picks (game_id, position, reason)
SELECT g.id, v.pos, v.reason
FROM public.games g
CROSS JOIN (VALUES
  ('pinball-punk', 43, 'Physics pinball with plunger charge and multiball'),
  ('space-trader', 44, 'Economy arcade loop with combat risk')
) AS v(slug, pos, reason)
WHERE g.slug = v.slug
ON CONFLICT DO NOTHING;
