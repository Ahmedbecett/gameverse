-- Wave 11 original games (GameVerse Studio) — word-forge, sky-courier, stack-king,
-- bubble-raid, orb-weaver. Idempotent: safe to re-run.

INSERT INTO public.games (
  slug, name, description, category, game_type, play_kind, engine,
  cover, platforms, status, link_status, featured
) VALUES
  ('word-forge', 'Word Forge',
   'Place scrambled letters into the hidden word across 8 timed rounds. Shuffle when stuck, chain combos, and protect your three hearts.',
   'puzzle', 'play', 'original', 'word-forge', '/covers/word-forge.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('sky-courier', 'Sky Courier',
   'Fly a paper plane through glowing rings, dodge birds, and manage your boost fuel in a parallax delivery run.',
   'arcade', 'play', 'original', 'sky-courier', '/covers/sky-courier.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('stack-king', 'Stack King',
   'Classic block-stacking with ghost previews, hard drops, line-clear cascades and a rising level speed curve.',
   'puzzle', 'play', 'original', 'stack-king', '/covers/stack-king.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('bubble-raid', 'Bubble Raid',
   'Pop clusters of three or more matching bubbles against a 60-second clock. Bigger clusters mean bigger combo multipliers.',
   'arcade', 'play', 'original', 'bubble-raid', '/covers/bubble-raid.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('orb-weaver', 'Orb Weaver',
   'Link orbs until every degree is filled without crossing your own threads. Six levels of growing network puzzles.',
   'puzzle', 'play', 'original', 'orb-weaver', '/covers/orb-weaver.svg',
   ARRAY['Web'], 'published', 'ok', false)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.games_i18n (game_id, locale, name, description)
SELECT g.id, loc.locale, loc.name, loc.description
FROM public.games g
CROSS JOIN (VALUES
  ('word-forge', 'ar', 'صقل الكلمات', 'رتب الحروف المبعثرة لتكوين الكلمة المخفية في 8 جولات. اخلط عند التعثر واحمِ قلوبك الثلاثة.'),
  ('word-forge', 'fr', 'Word Forge', 'Place les lettres pour former le mot caché sur 8 manches. Mélange quand tu bloques et garde tes trois vies.'),
  ('word-forge', 'es', 'Forja de Palabras', 'Coloca las letras para formar la palabra oculta en 8 rondas. Mezcla si te bloqueas y protege tus tres vidas.'),
  ('word-forge', 'pt-BR', 'Forja de Palavras', 'Encaixe as letras na palavra oculta em 8 rodadas. Mexa se travar e proteja seus três corações.'),
  ('word-forge', 'tr', 'Kelime Ocağı', 'Saklı kelimeyi 8 turda harflerle kur. Takılırsan karıştır ve üç canını koru.'),
  ('word-forge', 'id', 'Kata Api', 'Susun huruf menjadi kata tersembunyi dalam 8 ronde. Kocok saat macet dan jaga tiga nyawamu.'),
  ('sky-courier', 'ar', 'ساعي السماء', 'قد الطائرة الورقية عبر الحلقات المشعة، تجنب الطيور، وراقب وقود التعزيز.'),
  ('sky-courier', 'fr', 'Courier du Ciel', 'Pilote un avion en papier à travers les anneaux, évite les oiseaux et gère ton carburant.'),
  ('sky-courier', 'es', 'Mensajero del Cielo', 'Vuela un avión de papel por los anillos, esquiva aves y gestiona el combustible.'),
  ('sky-courier', 'pt-BR', 'Mensageiro do Céu', 'Voe com o avião de papel pelos anéis, desvie de aves e cuide do combustível.'),
  ('sky-courier', 'tr', 'Gökyüzü Kuryesi', 'Kâğıt uçağı halkalardan geçir, kuşlardan kaç ve yakıtını yönet.'),
  ('sky-courier', 'id', 'Kurir Langit', 'Terbangkan pesawat kertas melalui cincin, hindari burung, dan jaga bahan bakar.'),
  ('stack-king', 'ar', 'ملك التكديس', 'كدس المكعبات الكلاسيكي مع معاينة الشبح، السقوط السريع، وزيادة السرعة مع كل مستوى.'),
  ('stack-king', 'fr', 'Stack King', 'Empilement classique avec aperçu fantôme, chute rapide et vitesse croissante par niveau.'),
  ('stack-king', 'es', 'Rey de la Pila', 'Apilado clásico con fantasma, caída rápida y curva de velocidad por nivel.'),
  ('stack-king', 'pt-BR', 'Rei da Pilha', 'Empilhamento clássico com fantasma, queda rápida e velocidade crescente por fase.'),
  ('stack-king', 'tr', 'İstif Kralı', 'Hayalet önizlemeli klasik istifleme, hızlı düşüş ve seviye hız eğrisi.'),
  ('stack-king', 'id', 'Raja Tumpukan', 'Menumpuk klasik dengan pratinjau bayangan, jatuh cepat, dan kurva kecepatan per level.'),
  ('bubble-raid', 'ar', 'غارة الفقاعات', 'انفجر مجموعات ثلاث فقاعات متطابقة أو أكثر قبل انتهاء الستين ثانية.'),
  ('bubble-raid', 'fr', 'Raid de Bulles', 'Éclate des groupes de trois bulles ou plus avant la fin des 60 secondes.'),
  ('bubble-raid', 'es', 'Incursión de Burbujas', 'Reventa grupos de tres o más burbujas antes de que acaben los 60 segundos.'),
  ('bubble-raid', 'pt-BR', 'Raid de Bolhas', 'Estoure grupos de três ou mais bolhas antes dos 60 segundos acabarem.'),
  ('bubble-raid', 'tr', 'Kabarcık Baskını', '60 saniye bitmeden üç veya daha fazla kabarcığı patlat.'),
  ('bubble-raid', 'id', 'Serbuan Gelembung', 'Pecahkan tiga gelembung serupa atau lebih sebelum 60 detik habis.'),
  ('orb-weaver', 'ar', 'نساج الأجرام', 'اربط الأجرام حتى تكتمل كل درجة دون تقاطع الخيوط. ستة مستويات.'),
  ('orb-weaver', 'fr', 'Tisserand d’Orbes', 'Relie les orbes jusqu’à combler chaque degré sans croiser les fils. Six niveaux.'),
  ('orb-weaver', 'es', 'Tejedor de Orbes', 'Une los orbes hasta completar cada grado sin cruzar hilos. Seis niveles.'),
  ('orb-weaver', 'pt-BR', 'Tecedor de Orbes', 'Ligue os orbes até preencher cada grau sem cruzar fios. Seis fases.'),
  ('orb-weaver', 'tr', 'Orb Dokuyucu', 'İpleri çakıştırmadan her dereceyi doldurana kadar orbları bağla. Altı seviye.'),
  ('orb-weaver', 'id', 'Penenun Orb', 'Hubungkan orb hingga tiap derajat terisi tanpa menyilang benang. Enam level.')
) AS loc(slug, locale, name, description)
WHERE g.slug = loc.slug
ON CONFLICT (game_id, locale) DO NOTHING;

INSERT INTO public.editors_picks (game_id, position, reason)
SELECT g.id, v.pos, v.reason
FROM public.games g
CROSS JOIN (VALUES
  ('stack-king', 27, 'Deep block-stacking with ghost and cascades'),
  ('orb-weaver', 28, 'Non-crossing network puzzles that scale')
) AS v(slug, pos, reason)
WHERE g.slug = v.slug
ON CONFLICT DO NOTHING;
