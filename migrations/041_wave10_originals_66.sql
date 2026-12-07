-- Wave 10 original games (GameVerse Studio) — cargo-drop, ninja-wall, quiz-blitz,
-- pipe-dreams, meteor-miner. Idempotent: safe to re-run.

INSERT INTO public.games (
  slug, name, description, category, game_type, play_kind, engine,
  cover, platforms, status, link_status, featured
) VALUES
  ('cargo-drop', 'Cargo Drop',
   'Drop crates onto a dock platform and keep the stack stable. Center your landings for perfect combos and climb as high as the water allows.',
   'puzzle', 'play', 'original', 'cargo-drop', '/covers/cargo-drop.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('ninja-wall', 'Ninja Wall',
   'One-button wall climber: time your jumps between walls, grab shuriken stars, and dodge the falling debris as the tower rises.',
   'arcade', 'play', 'original', 'ninja-wall', '/covers/ninja-wall.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('quiz-blitz', 'Quiz Blitz',
   'Ten timed trivia questions across science, history, geography and more. Beat the 12-second clock and stack a streak for bonus points.',
   'trivia', 'play', 'original', 'quiz-blitz', '/covers/quiz-blitz.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('pipe-dreams', 'Pipe Dreams',
   'Rotate pipe tiles to connect the source to the drain before the water runs dry. Six levels of flow-plumbing fun.',
   'puzzle', 'play', 'original', 'pipe-dreams', '/covers/pipe-dreams.svg',
   ARRAY['Web'], 'published', 'ok', false),
  ('meteor-miner', 'Meteor Miner',
   'Crack falling meteors with timed clicks, chain combos for ore bonuses, and never strike the unstable ! bombs.',
   'arcade', 'play', 'original', 'meteor-miner', '/covers/meteor-miner.svg',
   ARRAY['Web'], 'published', 'ok', false)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.games_i18n (game_id, locale, name, description)
SELECT g.id, loc.locale, loc.name, loc.description
FROM public.games g
CROSS JOIN (VALUES
  ('cargo-drop', 'ar', 'سقوط الشحن', 'أسقط الصناديق على الرصيف وحافظ على توازن المكدسة. أصوّب الهبوط المثالي لسلاسل النقاط.'),
  ('cargo-drop', 'fr', 'Cargo Drop', 'Laisse tomber les caisses sur le quai et garde la pile stable. Vise les atterrissages parfaits pour enchaîner les points.'),
  ('cargo-drop', 'es', 'Caída de Carga', 'Suelta cajas en el muelle y mantén la pila estable. Aterriza al centro para combos perfectos.'),
  ('cargo-drop', 'pt-BR', 'Queda de Carga', 'Solte caixas no cais e mantenha a pilha estável. Aterrize no centro para combos perfeitos.'),
  ('cargo-drop', 'tr', 'Kargo Düşüşü', 'Kasaları rıhtıma bırak ve yığının dengede kal. Mükemmel inişlerle seri puan topla.'),
  ('cargo-drop', 'id', 'Jatuh Muatan', 'Jatuhkan peti ke dermaga dan jaga tumpukan tetap seimbang. Mendarat tepat untuk combo sempurna.'),
  ('ninja-wall', 'ar', 'نينجا الجدار', 'متسلق جدار بزر واحد: توقيت القفزات، اجمع النجوم، وتجنب الحجوم الساقطة.'),
  ('ninja-wall', 'fr', 'Ninja Wall', 'Grimpeur de murs à un bouton : chronomètre tes sauts, attrape les étoiles et évite les débris.'),
  ('ninja-wall', 'es', 'Ninja de Pared', 'Escalador de muros con un botón: sincroniza saltos, recoge estrellas y esquiva escombros.'),
  ('ninja-wall', 'pt-BR', 'Ninja da Parede', 'Escalador de muros de um botão: cronometre saltos, pegue estrelas e desvie de escombros.'),
  ('ninja-wall', 'tr', 'Duvar Ninjası', 'Tek tuşlu duvar tırmanıcısı: zıplamaları zamanla, yıldızları topla, enkazdan kaçın.'),
  ('ninja-wall', 'id', 'Ninja Dinding', 'Panjat dinding satu tombol: atur lompatan, kumpulkan bintang, hindari puing.'),
  ('quiz-blitz', 'ar', 'برق الاختبار', 'عشرة أسئلة معلوماتية بوقت محدد. اضرب ساعتك الاثني عشر وابنِ سلسلة نقاط.'),
  ('quiz-blitz', 'fr', 'Quiz Blitz', 'Dix questions générales minutées. Bat le chrono de 12 secondes et enchaîne les points.'),
  ('quiz-blitz', 'es', 'Quiz Relámpago', 'Diez preguntas generales con reloj. Vence los 12 segundos y encadena rachas.'),
  ('quiz-blitz', 'pt-BR', 'Quiz Relâmpago', 'Dez perguntas gerais com tempo. Vença os 12 segundos e acumule sequências.'),
  ('quiz-blitz', 'tr', 'Bilgi Fırtınası', 'Süreli on genel kültür sorusu. 12 saniyeyi yen ve seri puan topla.'),
  ('quiz-blitz', 'id', 'Kuis Kilat', 'Sepuluh pertanyaan umum bertempo. Kalahkan 12 detik dan raih combo.'),
  ('pipe-dreams', 'ar', 'أحلام الأنابيب', 'دوّر قطع الأنابيب لربط المصدر بالمدفى قبل نفاد الماء. ستة مستويات.'),
  ('pipe-dreams', 'fr', 'Pipe Dreams', 'Fais pivoter les tuyaux pour relier la source au drain avant la fin de l’eau. Six niveaux.'),
  ('pipe-dreams', 'es', 'Sueños de Tuberías', 'Gira las tuberías para unir la fuente al desagüe antes de que se acabe el agua. Seis niveles.'),
  ('pipe-dreams', 'pt-BR', 'Sonhos de Canos', 'Gire os canos para ligar a fonte ao ralo antes da água acabar. Seis fases.'),
  ('pipe-dreams', 'tr', 'Boru Hayalleri', 'Suyu bitmeden kaynağı çıkışa bağlamak için boruları çevir. Altı bölüm.'),
  ('pipe-dreams', 'id', 'Impian Pipa', 'Putar pipa untuk menghubungkan sumber ke saluran sebelum air habis. Enam level.'),
  ('meteor-miner', 'ar', 'تعدين النيازك', 'حطّم النيازك بالنقر المتتابع، اجمع التعدين، وتجنب القنابل غير المستقرة.'),
  ('meteor-miner', 'fr', 'Mineur de Météores', 'Frappe les météores au clic, enchaîne les combos et évite les bombes instables.'),
  ('meteor-miner', 'es', 'Minero de Meteoros', 'Rompe meteoros con clics encadenados y evita las bombas inestables.'),
  ('meteor-miner', 'pt-BR', 'Minero de Meteoros', 'Quebre meteoros com cliques em cadeia e evite as bombas instáveis.'),
  ('meteor-miner', 'tr', 'Meteor Madencisi', 'Tıklamalarla meteorları kır, serileri topla ve kararsız bombalardan kaçın.'),
  ('meteor-miner', 'id', 'Penambang Meteor', 'Hancurkan meteor dengan klik beruntun dan hindari bom yang tidak stabil.')
) AS loc(slug, locale, name, description)
WHERE g.slug = loc.slug
ON CONFLICT (game_id, locale) DO NOTHING;

INSERT INTO public.editors_picks (game_id, position, reason)
SELECT g.id, v.pos, v.reason
FROM public.games g
CROSS JOIN (VALUES
  ('cargo-drop', 25, 'Satisfying physics stacking with perfect-land combos'),
  ('quiz-blitz', 26, 'Timed trivia streaks across six knowledge categories')
) AS v(slug, pos, reason)
WHERE g.slug = v.slug
ON CONFLICT DO NOTHING;
