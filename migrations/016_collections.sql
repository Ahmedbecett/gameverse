-- R116: curated collections + game-of-the-day infrastructure.
-- Collections are hand-curated sets (Editor's Picks) with a curator note per item;
-- the daily pick is computed deterministically per UTC day in code (no table needed).
CREATE TABLE IF NOT EXISTS gameverse.collections (
  id SERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'editors-picks',
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gameverse.collection_items (
  id SERIAL PRIMARY KEY,
  collection_id INTEGER NOT NULL REFERENCES gameverse.collections(id) ON DELETE CASCADE,
  game_id INTEGER NOT NULL REFERENCES gameverse.games(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 1,
  note TEXT NOT NULL DEFAULT '',
  UNIQUE (collection_id, game_id)
);

CREATE TABLE IF NOT EXISTS gameverse.collections_i18n (
  collection_id INTEGER NOT NULL REFERENCES gameverse.collections(id) ON DELETE CASCADE,
  lang TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (collection_id, lang)
);

INSERT INTO gameverse.collections (slug, title, description, kind)
VALUES ('editors-picks', 'Editor''s Picks',
        'Hand-picked by GameVerse Studio: games we keep coming back to, each with a note on why it earned the spot. No algorithms, no paid placement — ever.',
        'editors-picks')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO gameverse.collection_items (collection_id, game_id, position, note)
SELECT c.id, g.id, v.pos, v.note
FROM (VALUES
  ('mindustry',    1, 'Factory automation at its finest: conveyors, drills and turret defense in one addictive loop.'),
  ('pixel-peaks',  2, 'Our own jump-and-run: real tile physics, double jumps and three hand-built peaks.'),
  ('supertux',     3, 'The GPL legend — a full free campaign starring Tux, straight from its official releases.'),
  ('star-siege',   4, 'Boss rushes done right: every third wave a mothership with patterns and phases.'),
  ('open-surge',   5, 'Sonic-style speed and momentum, openly licensed and lovingly maintained.'),
  ('orbit-catch',  6, 'One-orbit defense: thirty seconds to learn, hours to put down.')
) AS v(slug, pos, note)
JOIN gameverse.collections c ON c.slug = 'editors-picks'
JOIN gameverse.games g ON g.slug = v.slug
ON CONFLICT (collection_id, game_id) DO NOTHING;

INSERT INTO gameverse.collections_i18n (collection_id, lang, title, description)
SELECT c.id, v.lang, v.title, v.description
FROM (VALUES
  ('ar',    'مختارات المحرر', 'اختيارات يدوية من استوديو GameVerse: ألعاب نعود إليها دائماً، مع ملاحظة عن سبب استحقاقها المكان. لا خوارزميات ولا placements مدفوعة — أبداً.'),
  ('es',    'Selección del editor', 'Elegidos a mano por GameVerse Studio: juegos a los que siempre volvemos, cada uno con una nota sobre por qué lo merece. Sin algoritmos ni placement pagado.'),
  ('pt-BR', 'Escolhas do editor', 'Selecionados à mão pelo GameVerse Studio: jogos aos quais sempre voltamos, cada um com uma nota sobre por que merece o lugar. Sem algoritmos nem espaço pago.'),
  ('tr',    'Editörün Seçtikleri', 'GameVerse Studio''nun elle seçtikleri: hep döndüğümüz oyunlar ve her biri için neden bu yeri hak ettiğine dair bir not. Algoritma yok, ücretli yerleştirme yok.'),
  ('id',    'Pilihan Editor', 'Dipilih langsung oleh GameVerse Studio: game yang selalu kami mainkan lagi, masing-masing dengan catatan mengapa layak. Tanpa algoritma, tanpa penempatan berbayar.')
) AS v(lang, title, description)
JOIN gameverse.collections c ON c.slug = 'editors-picks'
ON CONFLICT (collection_id, lang) DO NOTHING;
