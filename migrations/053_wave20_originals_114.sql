-- Wave 20 original games — echo-cave, sky-salvage, cipher-shock,
-- koi-pond, metro-merge. Idempotent.

INSERT INTO public.games (
  slug, name, description, category, game_type, play_kind, engine,
  cover, platforms, status, link_status, featured
) VALUES
  ('echo-cave', 'Echo Cave',
   'Sonar through total darkness: ping to reveal crystal veins, but every pulse wakes the guardians.',
   'puzzle', 'play', 'original', 'echo-cave', '/covers/echo-cave.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('sky-salvage', 'Sky Salvage',
   'Pop balloon cargo above the delivery truck — mind the birds, five misses and the shift ends.',
   'action', 'play', 'original', 'sky-salvage', '/covers/sky-salvage.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('cipher-shock', 'Cipher Shock',
   'Lightning math duel: answer before the charge bar empties. Wrong answers shock your hearts.',
   'trivia', 'play', 'original', 'cipher-shock', '/covers/cipher-shock.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('koi-pond', 'Koi Pond',
   'A calm feeder: drop food for the koi, steer the school, and grow the pond’s score before dusk.',
   'casual', 'play', 'original', 'koi-pond', '/covers/koi-pond.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('metro-merge', 'Metro Merge',
   'Swap adjacent track tiles so every station outlet lights up before the move budget dies.',
   'puzzle', 'play', 'original', 'metro-merge', '/covers/metro-merge.svg',
   ARRAY['Web'], 'published', 'ok', false)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.games_i18n (game_id, locale, name, description)
SELECT g.id, loc.locale, loc.name, loc.description
FROM public.games g
CROSS JOIN (VALUES
  ('echo-cave', 'ar', 'كهف الصدى', 'تنقّل بالصدى في الظلام: أنر لتكشف البلورات، لكن كل نبضة توقظ الحراس.'),
  ('echo-cave', 'fr', 'Echo Cave', 'Sonar dans le noir total : révèle les cristaux, réveille les gardiens.'),
  ('echo-cave', 'es', 'Cueva Eco', 'Sonar en total oscuridad: revela cristales, despierta guardianes.'),
  ('echo-cave', 'pt-BR', 'Caverna Eco', 'Sonar no escuro: revele cristais, acorde guardiões.'),
  ('echo-cave', 'tr', 'Yankı Mağarası', 'Karanlıkta sonar: kristalleri açığa çıkar, bekçileri uyandırma.'),
  ('echo-cave', 'id', 'Gua Gema', 'Sonar dalam gelap: buka kristal, bangunkan penjaga.'),
  ('sky-salvage', 'ar', 'إنقاذ السماء', 'انفجر البالونات فوق الشاحنة — احذر الطيور، خمس إخفاقات وينتهي الدوام.'),
  ('sky-salvage', 'fr', 'Sky Salvage', 'Éclate les ballons au-dessus du camion — attention aux oiseaux.'),
  ('sky-salvage', 'es', 'Salvamento Aéreo', 'Revienta globos sobre el camión — cuidado con las aves.'),
  ('sky-salvage', 'pt-BR', 'Resgate Aéreo', 'Estoure balões sobre o caminho — cuidado com os pássaros.'),
  ('sky-salvage', 'tr', 'Gökyüzü Kurtarma', 'Kamyonun üstündeki balonları patlat — kuşlara dikkat.'),
  ('sky-salvage', 'id', 'Selamat Langit', 'Pecahkan balon di atas truk — hindari burung.'),
  ('cipher-shock', 'ar', 'صعقة الشفرة', '_math البرق: أجب قبل نفاد الشحنة. الإجابة الخاطئة تصعق القلوب.'),
  ('cipher-shock', 'fr', 'Cipher Shock', 'Duel mathématique : réponds avant la décharge.'),
  ('cipher-shock', 'es', 'Choque Cifra', 'Duelo matemático: responde antes de la descarga.'),
  ('cipher-shock', 'pt-BR', 'Choque Cifra', 'Duelo matemático: responda antes da descarga.'),
  ('cipher-shock', 'tr', 'Şifre Şoku', 'Matematik düellosu: boşalmadan cevapla.'),
  ('cipher-shock', 'id', 'Sengatan Sandi', 'Duel matematika: jawab sebelum muatan habis.'),
  ('koi-pond', 'ar', 'بركة الكoi', 'طقس هادئ: أنزل الطعام للأسماك ووجّه القطيع قبل الغروب.'),
  ('koi-pond', 'fr', 'Koi Pond', 'Moment calme : lancez à manger aux carpes avant la nuit.'),
  ('koi-pond', 'es', 'Estanque Koi', 'Momento tranquilo: da de comer a las koi antes del anochecer.'),
  ('koi-pond', 'pt-BR', 'Lago Koi', 'Momento calmo: alimente as koi antes do anoitecer.'),
  ('koi-pond', 'tr', 'Koi Havuzu', 'Sakin an: koilere yem ver, gün batmadan besle.'),
  ('koi-pond', 'id', 'Kolam Koi', 'Tenang: beri makan koi sebelum senja.'),
  ('metro-merge', 'ar', 'دمج المترو', 'بدّل قطع السكة المجاورة لتشغيل كل محطة قبل نفاد النقلات.'),
  ('metro-merge', 'fr', 'Metro Merge', 'Permute les tuiles de rail pour alimenter chaque station.'),
  ('metro-merge', 'es', 'Fusión Metro', 'Intercambia vías para alimentar cada estación.'),
  ('metro-merge', 'pt-BR', 'Metrô Fusão', 'Troque trilhos para energizar cada estação.'),
  ('metro-merge', 'tr', 'Metro Birleştir', 'Komşu ray karolarını takas et, her istasyonu çalıştır.'),
  ('metro-merge', 'id', 'Gabung Metro', 'Tukar ubin rel untuk menyalakan setiap stasiun.')
) AS loc(slug, locale, name, description)
WHERE g.slug = loc.slug
ON CONFLICT (game_id, locale) DO NOTHING;

INSERT INTO public.editors_picks (game_id, position, reason)
SELECT g.id, v.pos, v.reason
FROM public.games g
CROSS JOIN (VALUES
  ('echo-cave', 45, 'Sonar visibility stealth with risk-reward pings'),
  ('metro-merge', 46, 'Rail-swap puzzle with clean win conditions')
) AS v(slug, pos, reason)
WHERE g.slug = v.slug
ON CONFLICT DO NOTHING;
