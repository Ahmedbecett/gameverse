-- R104: C4 public player profiles + bundle B localized game copy.
-- Additive, idempotent.

-- Public profile switch (community feature; email/phone are never exposed).
ALTER TABLE gameverse.users ADD COLUMN IF NOT EXISTS profile_public BOOLEAN NOT NULL DEFAULT true;

-- Localized game copy (UI strings live in the app dictionary; game descriptions here).
CREATE TABLE IF NOT EXISTS gameverse.games_i18n (
  game_id          INTEGER NOT NULL REFERENCES gameverse.games(id) ON DELETE CASCADE,
  lang             TEXT NOT NULL,
  description      TEXT NOT NULL DEFAULT '',
  long_description TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (game_id, lang)
);

-- Bundle B: Spanish, Brazilian Portuguese, Turkish, Indonesian — one honest sentence
-- per published game, written for the catalog (no copied publisher copy).
INSERT INTO gameverse.games_i18n (game_id, lang, description)
SELECT g.id, v.lang, v.description
FROM (VALUES
  -- originals
  ('memory-grid','es','Entrena tu memoria: repite secuencias de neón cada vez más largas en este reto arcade de GameVerse.'),
  ('memory-grid','pt-BR','Treine sua memória: repita sequências de neon cada vez mais longas neste desafio arcade da GameVerse.'),
  ('memory-grid','tr','Hafızanı çalıştır: GameVerse''in bu arcade mücadelesinde giderek uzayan neon dizileri tekrar et.'),
  ('memory-grid','id','Latih memorimu: ulangi urutan neon yang makin panjang dalam tantangan arcade GameVerse ini.'),
  ('numfuse','es','Fusiona números iguales para alcanzar cifras mayores en este rompecabezas numérico adictivo.'),
  ('numfuse','pt-BR','Funda números iguais para alcançar valores maiores neste viciante quebra-cabeça numérico.'),
  ('numfuse','tr','Aynı sayıları birleştirerek daha büyük değerlere ulaş: bağımlılık yapan sayı bulmacası.'),
  ('numfuse','id','Gabungkan angka serupa untuk mencapai nilai lebih besar dalam puzzle angka yang adiktif.'),
  ('pixel-trail','es','Guía tu estela de píxeles por laberintos retro sin chocar contigo mismo.'),
  ('pixel-trail','pt-BR','Guie sua trilha de pixels por labirintos retrô sem colidir com você mesmo.'),
  ('pixel-trail','tr','Piksel izini retro labirentlerde, kendine çarpmadan yönet.'),
  ('pixel-trail','id','Pandu jejak pikselmu melewati labirin retro tanpa menabrak dirimu sendiri.'),
  ('neon-lane','es','Corre por autopistas de neón esquivando el tráfico a velocidad creciente.'),
  ('neon-lane','pt-BR','Corra por pistas de neon desviando do trânsito em velocidade crescente.'),
  ('neon-lane','tr','Neon otoyollarda artan hızla trafikten kaç.'),
  ('neon-lane','id','Melaju di jalur neon sambil menghindari lalu lintas yang makin cepat.'),
  ('shadow-dash','es','Corre, salta y atraviesa cinco zonas de sombras en este runner de acción original de GameVerse.'),
  ('shadow-dash','pt-BR','Corra, pule e atravesse cinco zonas de sombras neste runner de ação original da GameVerse.'),
  ('shadow-dash','tr','Koş, zıpla ve gölgelerin beş bölgesinden geç: GameVerse''in özgün aksiyon runner''ı.'),
  ('shadow-dash','id','Lari, lompat, dan tembus lima zona bayangan dalam runner aksi orisinal GameVerse.'),
  ('jewel-quest','es','Combina gemas en 12 temas deslumbrantes y encadena combos en este clásico puzzle match-3.'),
  ('jewel-quest','pt-BR','Combine joias em 12 temas deslumbrantes e encadeie combos neste clássico puzzle match-3.'),
  ('jewel-quest','tr','12 göz alıcı temada mücevherleri eşleştir, kombolar zincirle: klasik match-3 bulmaca.'),
  ('jewel-quest','id','Cocokkan permata dalam 12 tema memukau dan rangkai combo di puzzle match-3 klasik ini.'),
  ('nitro-street','es','Derrapa por tres circuitos urbanos y usa el nitro en el momento justo en este juego de carreras.'),
  ('nitro-street','pt-BR','Derrape em três circuitos urbanos e use o nitro no momento certo neste jogo de corrida.'),
  ('nitro-street','tr','Üç şehir pistinde drift yap, nitroyu tam zamanında bas: sokak yarışı oyunu.'),
  ('nitro-street','id','Drift di tiga sirkuit kota dan pakai nitro di momen tepat dalam game balap ini.'),
  -- open-source downloads
  ('mindustry','es','Defiende tu base con torretas y cintas logísticas en este clásico open-source de estrategia y tower defense.'),
  ('mindustry','pt-BR','Defenda sua base com torres e esteiras logísticas neste clássico open-source de estratégia e tower defense.'),
  ('mindustry','tr','Kuleler ve lojik bantlarla üssünü savun: açık kaynak strateji ve tower defense klasiği.'),
  ('mindustry','id','Pertahankan markas dengan turret dan konveyor logistik dalam klasik open-source strategi dan tower defense.'),
  ('luanti','es','Explora y construye en un mundo de bloques infinito con este motor open-source (antes Minetest).'),
  ('luanti','pt-BR','Explore e construa em um mundo de blocos infinito com este motor open-source (ex-Minetest).'),
  ('luanti','tr','Sonsuz blok dünyasında keşfet ve inşa et: açık kaynak motor (eski Minetest).'),
  ('luanti','id','Jelajahi dan bangun di dunia blok tak terbatas dengan engine open-source ini (dulu Minetest).'),
  ('unciv','es','Reconstruye una civilización desde cero en este homenaje open-source a Civilization, por turnos.'),
  ('unciv','pt-BR','Reconstrua uma civilização do zero nesta homenagem open-source ao Civilization, por turnos.'),
  ('unciv','tr','Sıfırdan bir uygarlık kur: Civilization''a açık kaynak saygı duruşu, sıra tabanlı.'),
  ('unciv','id','Bangun kembali peradaban dari nol dalam penghormatan open-source bagi Civilization, berbasis giliran.'),
  ('shattered-pixel-dungeon','es','Desciende por mazmorras generadas al azar en este roguelike open-source de culto.'),
  ('shattered-pixel-dungeon','pt-BR','Desça por masmorras geradas aleatoriamente neste roguelike open-source de culto.'),
  ('shattered-pixel-dungeon','tr','Rastgele üretilen zindanlarda ilerle: kült açık kaynak roguelike.'),
  ('shattered-pixel-dungeon','id','Turuni dungeon acak dalam roguelike open-source kultus ini.'),
  ('supertuxkart','es','Carreras de karts con personajes libres, pistas locas y multijugador local en 3D.'),
  ('supertuxkart','pt-BR','Corridas de kart com personagens livres, pistas malucas e multiplayer local em 3D.'),
  ('supertuxkart','tr','Özgür karakterlerle kart yarışı: çılgın pistler ve yerel çok oyunculu 3D.'),
  ('supertuxkart','id','Balap kart dengan karakter bebas, lintasan seru, dan multiplayer lokal 3D.'),
  ('openra','es','El clásico RTS de los 95 renacido: motor open-source con escaramuzas y mapas modernos.'),
  ('openra','pt-BR','O clássico RTS dos anos 95 renasce: motor open-source com escaramuças e mapas modernos.'),
  ('openra','tr','90''ların klasik RTS''i yeniden doğdu: modern haritalı açık kaynak motor.'),
  ('openra','id','RTS klasik era 95-an lahir kembali: engine open-source dengan skirmish dan peta modern.'),
  ('warzone-2100','es','RTS futurista open-source con árboles tecnológicos y campañas completas, gratis para siempre.'),
  ('warzone-2100','pt-BR','RTS futurista open-source com árvores tecnológicas e campanhas completas, grátis para sempre.'),
  ('warzone-2100','tr','Teknoloji ağaçları ve tam kampanyalarla fütüristik açık kaynak RTS, sonsuza dek ücretsiz.'),
  ('warzone-2100','id','RTS futuristik open-source dengan pohon teknologi dan kampanye penuh, gratis selamanya.'),
  ('minecraft','es','El fenómeno mundial de los bloques: enlazamos siempre a la tienda oficial de Mojang.'),
  ('minecraft','pt-BR','O fenômeno mundial dos blocos: linkamos sempre à loja oficial da Mojang.'),
  ('minecraft','tr','Blok fenomeninin kalbi: her zaman Mojang''ın resmi mağazasına bağlantı veririz.'),
  ('minecraft','id','Fenomena blok dunia: kami selalu menautkan toko resmi Mojang.'),
  ('gta-san-andreas','es','La leyenda de mundo abierto de Rockstar: solo punteros a tiendas oficiales, nunca copias.'),
  ('gta-san-andreas','pt-BR','A lenda de mundo aberto da Rockstar: apenas ponteiros para lojas oficiais, nunca cópias.'),
  ('gta-san-andreas','tr','Rockstar''ın açık dünya efsanesi: yalnızca resmi mağaza işaretçileri, asla kopya.'),
  ('gta-san-andreas','id','Legenda open-world Rockstar: hanya tautan ke toko resmi, tanpa salinan.'),
  ('pixel-wheels','es','Carreras retro de píxeles con física divertida, gratis y open-source para PC y Android.'),
  ('pixel-wheels','pt-BR','Corridas retrô de pixels com física divertida, grátis e open-source para PC e Android.'),
  ('pixel-wheels','tr','Eğlenceli fizikli retro piksel yarışı: PC ve Android için ücretsiz açık kaynak.'),
  ('pixel-wheels','id','Balap piksel retro dengan fisika seru, gratis dan open-source untuk PC dan Android.'),
  ('osu-lazer','es','El editor/juego rítmico open-source de referencia: precisión pura al ritmo de tu música.'),
  ('osu-lazer','pt-BR','O jogo rítmico open-source de referência: precisão pura no ritmo da sua música.'),
  ('osu-lazer','tr','Referans açık kaynak ritim oyunu: müziğin temposunda saf hassasiyet.'),
  ('osu-lazer','id','Game ritme open-source rujukan: presisi murni mengikuti irama musikmu.'),
  ('devilutionx','es','El Diablo original reconstruido por ingeniería inversa legítima y open-source; trae tu copia del juego.'),
  ('devilutionx','pt-BR','O Diablo original recriado por engenharia reversa legítima e open-source; traga sua cópia do jogo.'),
  ('devilutionx','tr','Orijinal Diablo, yasal ters mühendislikle açık kaynak olarak yeniden inşa edildi; oyun kopyanı getir.'),
  ('devilutionx','id','Diablo asli dibangun ulang lewat reverse engineering legal dan open-source; bawa salinan gamemu.'),
  ('cataclysm-dda','es','Sobrevive al apocalipsis zombie en el simulador open-source más profundo que existe.'),
  ('cataclysm-dda','pt-BR','Sobreviva ao apocalipse zumbi no simulador open-source mais profundo que existe.'),
  ('cataclysm-dda','tr','Kıyamet sonrası zombi dünyasında hayatta kal: en derin açık kaynak simülatör.'),
  ('cataclysm-dda','id','Bertahan di kiamat zombie dalam simulator open-source terdalam yang ada.'),
  ('open-surge','es','Plataformas y velocidad al estilo Sonic, 100% libre y con editor de fases incluido.'),
  ('open-surge','pt-BR','Plataforma e velocidade ao estilo Sonic, 100% livre e com editor de fases incluído.'),
  ('open-surge','tr','Sonic tarzı hız ve platform: %100 özgür, bölüm editörü dahil.'),
  ('open-surge','id','Platform dan kecepatan ala Sonic, 100% bebas dengan editor level bawaan.')
) AS v(slug, lang, description)
JOIN gameverse.games g ON g.slug = v.slug
ON CONFLICT (game_id, lang) DO NOTHING;
