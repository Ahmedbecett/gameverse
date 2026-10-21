-- 005: public support inbox (real messages, owner notified by Brevo) + platform news feed (real events only)
CREATE TABLE IF NOT EXISTS gameverse.support_messages (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL,
  message    TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gameverse.news (
  id         SERIAL PRIMARY KEY,
  title_en   TEXT NOT NULL,
  title_ar   TEXT NOT NULL,
  title_fr   TEXT NOT NULL,
  body_en    TEXT NOT NULL,
  body_ar    TEXT NOT NULL,
  body_fr    TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO gameverse.news (title_en, title_ar, title_fr, body_en, body_ar, body_fr, created_at)
SELECT title_en, title_ar, title_fr, body_en, body_ar, body_fr, created_at::timestamptz FROM (VALUES
 (
  'Partnership applications submitted to Poki, itch.io and GameDistribution',
  'إرسال طلبات الشراكة إلى Poki و itch.io و GameDistribution',
  'Candidatures de partenariat envoyées à Poki, itch.io et GameDistribution',
  'We sent our publisher applications to Poki (originals submission), itch.io (studio onboarding, HTML5 + payments checklist) and GameDistribution / Azerion (direct game integration), from the studio verified sender. Replies are pending; every program status is tracked publicly on the Partners page. No partner content is integrated before a signed approval.',
  'أرسلنا طلبات النشر إلى Poki (تقديم الألعاب الأصلية) و itch.io (تسجيل الاستوديو، قائمة HTML5 والمدفوعات) و GameDistribution / Azerion (تكامل مباشر للألعاب)، من بريد الاستوديو الموثّق. الردود قيد الانتظار، وحالة كل برنامج منشورة علناً في صفحة الشركاء. لا يُدمج أي محتوى شريك قبل موافقة موثّقة.',
  'Nous avons envoyé nos candidatures à Poki (soumission d''originaux), itch.io (intégration du studio, checklist HTML5 + paiements) et GameDistribution / Azerion (intégration directe), depuis l''expéditeur vérifié du studio. Réponses en attente ; chaque statut est publié sur la page Partenaires. Aucun contenu partenaire avant approbation signée.',
  '2026-10-21 10:00:00+00'
 ),
 (
  'Email sign-in codes are live for every player',
  'رموز الدخول عبر البريد الإلكتروني متاحة الآن لكل اللاعبين',
  'Codes de connexion par e-mail actifs pour tous les joueurs',
  'Players can now enter with a one-time code sent by email (Brevo), in addition to Google sign-in. The code proves inbox ownership, is protected by the robot check and rate limits, and unlocks playing, downloads, favorites and reviews. The SMS channel stays disabled until the Brevo SMS add-on is active — we do not fake delivery.',
  'يمكن للاعبين الآن الدخول برمز لمرة واحدة يُرسل بالبريد الإلكتروني (Brevo) إضافة إلى الدخول عبر Google. الرمز يثبت ملكية صندوق البريد، ومحمي بفحص الروبوت وحدود المعدل، ويفتح اللعب والتنزيلات والمفضلة والتقييمات. قناة SMS تبقى معطّلة حتى تفعيل إضافة Brevo SMS — لا نرسل تسليمات وهمية.',
  'Les joueurs peuvent désormais se connecter par code à usage unique envoyé par e-mail (Brevo), en plus de Google. Le code prouve la possession de la boîte mail, protégé par anti-robot et limites de débit, et débloque jeu, téléchargements, favoris et avis. Le canal SMS reste désactivé jusqu''à l''add-on Brevo SMS.',
  '2026-10-21 08:00:00+00'
 ),
 (
  'Google sign-in verified end-to-end on the live domain',
  'التحقق من الدخول عبر Google نهايةً إلى نهاية على النطاق الحي',
  'Connexion Google vérifiée de bout en bout sur le domaine live',
  'The production domain was added to the Firebase authorized domains and the server service key was rotated to the matching project. The sign-in popup now reaches the real Google account chooser, and server-side token verification uses the correct project audience. Sign-in stays mandatory before playing or downloading.',
  'تمت إضافة نطاق الإنتاج إلى النطاقات المصرّح بها في Firebase وتدوير مفتاح خدمة الخادم إلى المشروع المطابق. نافذة الدخول تصل الآن إلى منتقي حسابات Google الحقيقي، والتحقق من الرمز في الخادم يستخدم جمهور المشروع الصحيح. يبقى الدخول إجبارياً قبل اللعب أو التنزيل.',
  'Le domaine de production a été ajouté aux domaines autorisés Firebase et la clé de service serveur a été tournée vers le bon projet. La popup atteint désormais le vrai sélecteur de compte Google, et la vérification serveur utilise la bonne audience. La connexion reste obligatoire avant de jouer ou télécharger.',
  '2026-10-20 18:00:00+00'
 ),
 (
  'Source governance: publisher and permission evidence per game',
  'حوكمة المصادر: ناشر وإثبات إذن لكل لعبة',
  'Gouvernance des sources : éditeur et preuve d''autorisation par jeu',
  'Every game row in the studio admin now carries publisher, permission/licence evidence, link status from real HEAD checks and a publication status. Nothing is published without a working link and documented rights, and third-party games are only integrated through official embeds or store links — never re-hosted files.',
  'أصبح كل سجل لعبة في لوحة الإدارة يحمل الناشر وإثبات الإذن/الترخيص وحالة الرابط من فحوص HEAD حقيقية وحالة نشر. لا يُنشر شيء دون رابط يعمل وحقوق موثّقة، وألعاب الطرف الثالث تُدمج فقط عبر تضمين رسمي أو روابط المتاجر — لا ملفات معاد استضافتها.',
  'Chaque jeu en admin porte désormais éditeur, preuve d''autorisation/licence, état du lien via de vrais contrôles HEAD et statut de publication. Rien n''est publié sans lien fonctionnel et droits documentés ; les jeux tiers passent uniquement par des intégrations officielles ou liens de store.',
  '2026-10-19 12:00:00+00'
 )
) AS v(title_en, title_ar, title_fr, body_en, body_ar, body_fr, created_at)
WHERE NOT EXISTS (SELECT 1 FROM gameverse.news);
