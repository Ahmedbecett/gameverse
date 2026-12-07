-- 033_platform_complete.sql
-- Idempotent seed of canonical membership plans, curated GameVerse Studio store products (16:9 WebP covers),
-- and cleanup of bogus automated Wikimedia OpenRA screenshot matches.

UPDATE gameverse.games
   SET screenshots = '[]'::jsonb, updated_at = now()
 WHERE slug = 'openra' AND screenshots::text LIKE '%An-124%';

INSERT INTO gameverse.membership_plans (tier, interval, name, price_cents, currency, benefits, active)
VALUES
  ('plus', 'month', 'GameVerse Plus Monthly', 399, 'USD', '{"items":["play_online","community_read","community_post","no_ads","library_cloud","support_priority"]}', true),
  ('plus', 'year',  'GameVerse Plus Yearly', 3599, 'USD', '{"items":["play_online","community_read","community_post","no_ads","library_cloud","support_priority"]}', true),
  ('pro',  'month', 'GameVerse Pro Monthly',  799, 'USD', '{"items":["play_online","community_read","community_post","no_ads","library_cloud","support_priority","pro_badge","early_access"]}', true),
  ('pro',  'year',  'GameVerse Pro Yearly',  7199, 'USD', '{"items":["play_online","community_read","community_post","no_ads","library_cloud","support_priority","pro_badge","early_access"]}', true)
ON CONFLICT (tier, interval) DO NOTHING;

INSERT INTO gameverse.products (slug, kind, title, description, i18n, cover_image, price_cents, compare_at_cents, currency, game_id, delivery, status)
VALUES
  (
    'gameverse-originals-ultimate-bundle',
    'bundle',
    'GameVerse Originals — Ultimate Supporter Bundle',
    'Unlock the collector edition across all 26 in-house GameVerse Studio originals with permanent cloud library entitlement.',
    '{"ar":{"title":"حزمة ألعاب GameVerse الأصلية المتكاملة","description":"إصدار الداعمين الكامل لجميع ألعاب استوديو GameVerse الـ 26 الأصلية مع حفظ سحابي دائم في مكتبتك الرقمية."},"fr":{"title":"Pack Intégral GameVerse Originals","description":"Édition collector regroupant les 26 créations originales de GameVerse Studio."}}'::jsonb,
    '/covers/pixel-trail.webp',
    999,
    1499,
    'USD',
    (SELECT id FROM gameverse.games WHERE slug = 'pixel-trail' LIMIT 1),
    'library',
    'published'
  ),
  (
    'season-1-arena-pass',
    'season_pass',
    'Season 1 Competitive Arena Pass',
    'Official seasonal supporter pass for Daily Challenges and competitive GameVerse arcade & strategy leaderboards.',
    '{"ar":{"title":"تذكرة الموسم الأول التنافسية — Arena Pass","description":"التذكرة الموسمية الرسمية لدعم التحديات اليومية ومنافسات الصدارة."},"fr":{"title":"Passe Arène Compétitive — Saison 1","description":"Passe saisonnier officiel pour les défis quotidiens."}}'::jsonb,
    '/covers/dune-duel.webp',
    499,
    699,
    'USD',
    (SELECT id FROM gameverse.games WHERE slug = 'dune-duel' LIMIT 1),
    'library',
    'published'
  ),
  (
    'nova-horde-nebula-expansion',
    'dlc',
    'Starbound Survivors — Nebula Expansion Pack',
    'Digital supporter expansion celebrating Starbound Survivors with instant cloud library unlocks.',
    '{"ar":{"title":"إضافة السديم — توسعة Starbound Survivors","description":"إضافة رقمية داعمة للعبة البقاء الفضائية مع تسليم فوري إلى مكتبتك الشخصية."}}'::jsonb,
    '/covers/nova-horde.webp',
    299,
    399,
    'USD',
    (SELECT id FROM gameverse.games WHERE slug = 'nova-horde' LIMIT 1),
    'library',
    'published'
  ),
  (
    'rune-bastion-citadel-pack',
    'dlc',
    'Rune Bastion — Citadel Commander DLC',
    'Tactical supporter expansion for Rune Bastion tower defense enthusiasts.',
    '{"ar":{"title":"حزمة قائد القلعة — إضافة Rune Bastion","description":"توسعة تكتيكية مخصصة لعشاق الدفاع عن الأبراج في Rune Bastion."}}'::jsonb,
    '/covers/rune-bastion.webp',
    249,
    NULL,
    'USD',
    (SELECT id FROM gameverse.games WHERE slug = 'rune-bastion' LIMIT 1),
    'library',
    'published'
  ),
  (
    'neon-lane-cyber-cosmetics',
    'cosmetic',
    'Neon Lane — Cyber Overdrive Cosmetic Pack',
    'Synthwave neon collector pack supporting GameVerse Studio original arcade racers.',
    '{"ar":{"title":"حزمة النيون السايبر التجميلية — Neon Lane","description":"حزمة تجميلية بطابع النيون المستقبلي لدعم ألعاب السباق الأصلية."}}'::jsonb,
    '/covers/neon-lane.webp',
    199,
    299,
    'USD',
    (SELECT id FROM gameverse.games WHERE slug = 'neon-lane' LIMIT 1),
    'library',
    'published'
  ),
  (
    'star-siege-supporter-edition',
    'game',
    'Star Siege — Studio Collector Edition',
    'Collector digital edition of GameVerse Studio’s arcade space shooter with permanent library ownership.',
    '{"ar":{"title":"إصدار المقتنين — Star Siege Studio Edition","description":"النسخة الرقمية الخاصة من لعبة القتال الفضائي الأصلية مع ملكية دائمة في مكتبتك."}}'::jsonb,
    '/covers/star-siege.webp',
    349,
    499,
    'USD',
    (SELECT id FROM gameverse.games WHERE slug = 'star-siege' LIMIT 1),
    'library',
    'published'
  )
ON CONFLICT (slug) DO UPDATE SET
  cover_image = EXCLUDED.cover_image,
  description = EXCLUDED.description,
  i18n = EXCLUDED.i18n,
  updated_at = now();
