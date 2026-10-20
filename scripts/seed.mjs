/* Seeds real content only:
   - 4 original GameVerse games (engines bundled in src/games/engines/*, covers are our own SVGs).
   - 4 open-source games whose release metadata below was fetched LIVE from the GitHub Releases API
     on 2026-10-20 (tag / asset sizes / publish date are verbatim API values, not estimates).
   - Link health is verified with a real HTTP HEAD request at seed time and stored as link_status.
   Idempotent: re-running updates by slug, never duplicates. */
import pg from 'pg';

const url = process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL missing'); process.exit(1); }
const client = new pg.Client({ connectionString: url, ssl: url.includes('localhost') ? undefined : { rejectUnauthorized: false } });
await client.connect();

const ownerEmail = (process.env.ADMIN_EMAIL ?? 'ahmedbecetti41@gmail.com').toLowerCase();
await client.query(
  `INSERT INTO gameverse.users (username, email, role) VALUES ('Ahmed', $1, 'admin')
   ON CONFLICT (email) DO UPDATE SET role = 'admin'`,
  [ownerEmail]
);

const categories = [
  ['puzzle', 'Puzzle', 'Brain teasers, memory and logic games.'],
  ['adventure', 'Adventure', 'Explore worlds, jump trails and dungeon depths.'],
  ['racing', 'Racing', 'Speed, lanes and karts — against the clock or the field.'],
  ['strategy', 'Strategy', 'Build, plan and out-think your opponents.']
];
for (const [slug, name, description] of categories) {
  await client.query(
    `INSERT INTO gameverse.categories (slug, name, description) VALUES ($1,$2,$3)
     ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description`,
    [slug, name, description]
  );
}
const catId = async (slug) => (await client.query('SELECT id FROM gameverse.categories WHERE slug=$1', [slug])).rows[0].id;

async function headOk(u) {
  try {
    const r = await fetch(u, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(15000) });
    if (r.ok) return true;
    const g = await fetch(u, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(15000) });
    return g.ok;
  } catch { return false; }
}

const games = [
  {
    slug: 'memory-grid', title: 'Memory Grid', category: 'puzzle',
    description: 'Flip the neon cards and clear the board by matching pairs before the timer runs out.',
    long_description: 'Memory Grid is an original GameVerse concentration game. A grid of face-down cards hides matching symbol pairs. Flip two cards per turn, remember what you saw, and clear the board in as few moves as possible. Your final score and move count are recorded on your profile when you sign in.',
    platforms: ['Web'], game_type: 'play', play_kind: 'original', engine: 'memory-grid',
    developer: 'GameVerse Studio', license_type: 'Original — GameVerse owned',
    source_note: 'Built in-house for GameVerse. Canvas engine, art and sounds are original.',
    instructions: 'Tap or click two cards to flip them. Match all pairs. Fewer moves = higher score. Works with mouse and touch.',
    cover_image: '/covers/memory-grid.svg'
  },
  {
    slug: 'numfuse', title: 'NumFuse', category: 'puzzle',
    description: 'Slide the numbered tiles and fuse them to reach the 2048 tile in this original puzzle.',
    long_description: 'NumFuse is our original sliding-tile puzzle. Every swipe merges equal numbers into one: 2+2=4, 4+4=8, all the way to the legendary 2048 tile. Plan ahead — the board fills fast. Swipe on mobile or use arrow keys on desktop.',
    platforms: ['Web'], game_type: 'play', play_kind: 'original', engine: 'numfuse',
    developer: 'GameVerse Studio', license_type: 'Original — GameVerse owned',
    source_note: 'Built in-house for GameVerse. Original implementation and artwork.',
    instructions: 'Swipe or use arrow keys to slide all tiles. Equal tiles merge into their sum. Reach 2048 to win.',
    cover_image: '/covers/numfuse.svg'
  },
  {
    slug: 'pixel-trail', title: 'Pixel Trail', category: 'adventure',
    description: 'Run, jump and collect energy cores across three hand-built platformer trails.',
    long_description: 'Pixel Trail is an original 2D platformer. Sprint across floating platforms, jump gaps, stomp hazards and collect every energy core to open the exit portal. Three trails of rising difficulty, one goal: reach the portal.',
    platforms: ['Web'], game_type: 'play', play_kind: 'original', engine: 'pixel-trail',
    developer: 'GameVerse Studio', license_type: 'Original — GameVerse owned',
    source_note: 'Built in-house for GameVerse. Canvas engine and level design are original.',
    instructions: 'Arrow keys / A-D to run, Space or W or on-screen button to jump. On touch screens use the on-screen controls. Collect all cores to open the portal.',
    cover_image: '/covers/pixel-trail.svg'
  },
  {
    slug: 'neon-lane', title: 'Neon Lane', category: 'racing',
    description: 'Dodge traffic on a neon highway and survive as long as you can at rising speed.',
    long_description: 'Neon Lane is an original arcade racer. Steer your craft between traffic on an endless neon highway. Speed rises over time; one contact ends the run. Your survival score is saved when you play signed in.',
    platforms: ['Web'], game_type: 'play', play_kind: 'original', engine: 'neon-lane',
    developer: 'GameVerse Studio', license_type: 'Original — GameVerse owned',
    source_note: 'Built in-house for GameVerse. Canvas engine and artwork are original.',
    instructions: 'Left/Right arrows or A/D to steer; on touch, tap the left or right half of the play area. Avoid traffic; speed increases over time.',
    cover_image: '/covers/neon-lane.svg'
  },
  {
    slug: 'mindustry', title: 'Mindustry', category: 'strategy',
    description: 'Open-source factory-building tower defense: mine, convey, craft and defend your core.',
    long_description: 'Mindustry is a free, open-source hybrid of base-building and tower defense. Build elaborate supply chains of conveyor belts to feed ammo into your turrets, produce materials for construction, and defend your structures from waves of enemies. Campaigns and custom maps included.',
    platforms: ['Windows', 'macOS', 'Linux'], game_type: 'download', play_kind: null,
    download_url: 'https://github.com/Anuken/Mindustry/releases/tag/v160.7',
    download_assets: [
      { label: 'Desktop (jar, all platforms)', url: 'https://github.com/Anuken/Mindustry/releases/download/v160.7/Mindustry.jar', size_bytes: 88677884 }
    ],
    developer: 'Anuken & contributors', license_type: 'GPL-3.0 (open source)',
    source_note: 'Official GitHub release v160.7 (published 2026-10-08). We link the official artifact only; nothing is re-hosted.',
    version: 'v160.7', file_size_bytes: 88677884, released_at: '2026-10-08T00:20:39Z',
    requirements: 'Java 8+ runtime. 2 GB RAM recommended.',
    cover_image: '/covers/mindustry.svg'
  },
  {
    slug: 'unciv', title: 'Unciv', category: 'strategy',
    description: 'Open-source turn-based civilization builder — an open re-implementation of a classic 4X formula.',
    long_description: 'Unciv is a free and open-source turn-based strategy game in the classic civilization-building genre: settle cities, research technologies, negotiate or conquer. Runs on desktop and Android, with mod support and no ads.',
    platforms: ['Windows', 'Linux', 'Android'], game_type: 'download', play_kind: null,
    download_url: 'https://github.com/yairm210/Unciv/releases/tag/4.22.12',
    download_assets: [
      { label: 'Windows 64-bit (zip)', url: 'https://github.com/yairm210/Unciv/releases/download/4.22.12/Unciv-Windows64.zip', size_bytes: 104808662 },
      { label: 'Android (signed apk)', url: 'https://github.com/yairm210/Unciv/releases/download/4.22.12/Unciv-signed.apk', size_bytes: 27539745 }
    ],
    developer: 'Yair Morgenstern & contributors', license_type: 'MPL-2.0 (open source)',
    source_note: 'Official GitHub release 4.22.12 (published 2026-10-18). Official artifacts only; nothing re-hosted.',
    version: '4.22.12', file_size_bytes: 104808662, released_at: '2026-10-18T14:39:16Z',
    requirements: 'Desktop: Java 8+. Android 5.0+. 1 GB RAM.',
    cover_image: '/covers/unciv.svg'
  },
  {
    slug: 'shattered-pixel-dungeon', title: 'Shattered Pixel Dungeon', category: 'adventure',
    description: 'Open-source roguelike dungeon crawler: every run is a new dungeon, every death a lesson.',
    long_description: 'Shattered Pixel Dungeon is a free, open-source roguelike with randomly generated levels, deep item systems and permadeath. Explore the dungeon, level your hero, and see how deep you can go. Regular updates from the developer.',
    platforms: ['Windows', 'macOS', 'Linux', 'Android'], game_type: 'download', play_kind: null,
    download_url: 'https://github.com/00-Evan/shattered-pixel-dungeon/releases/tag/v4.0.2',
    download_assets: [
      { label: 'Windows (zip)', url: 'https://github.com/00-Evan/shattered-pixel-dungeon/releases/download/v4.0.2/ShatteredPD-v4.0.2-Windows.zip', size_bytes: 108216769 },
      { label: 'Android (apk)', url: 'https://github.com/00-Evan/shattered-pixel-dungeon/releases/download/v4.0.2/ShatteredPD-v4.0.2-Android.apk', size_bytes: 30275058 }
    ],
    developer: 'Evan (00-Evan) & contributors', license_type: 'GPL-3.0 (open source)',
    source_note: 'Official GitHub release v4.0.2 (published 2026-10-07). Official artifacts only; nothing re-hosted.',
    version: 'v4.0.2', file_size_bytes: 108216769, released_at: '2026-10-07T16:13:50Z',
    requirements: 'Desktop: Java 8+. Android 4.4+. 1 GB RAM.',
    cover_image: '/covers/shattered-pixel-dungeon.svg'
  },
  {
    slug: 'supertuxkart', title: 'SuperTuxKart', category: 'racing',
    description: 'Open-source kart racer with dozens of tracks, characters and modes — free for everyone.',
    long_description: 'SuperTuxKart is a free, open-source 3D kart racing game: story mode, championships, time trials, online battles and a garage of quirky characters. Fully community-built with original artwork.',
    platforms: ['Windows', 'macOS', 'Linux', 'Android'], game_type: 'download', play_kind: null,
    download_url: 'https://github.com/supertuxkart/stk-code/releases/tag/1.5',
    download_assets: [
      { label: 'Windows (zip)', url: 'https://github.com/supertuxkart/stk-code/releases/download/1.5/SuperTuxKart-1.5-win.zip', size_bytes: 922430727 },
      { label: 'Android (apk)', url: 'https://github.com/supertuxkart/stk-code/releases/download/1.5/SuperTuxKart-1.5.apk', size_bytes: 183727403 }
    ],
    developer: 'SuperTuxKart team', license_type: 'GPL-3.0 (open source)',
    source_note: 'Official GitHub release 1.5 (published 2025-10-20). Official artifacts only; nothing re-hosted.',
    version: '1.5', file_size_bytes: 922430727, released_at: '2025-10-20T16:48:01Z',
    requirements: 'GPU with OpenGL 3.3+. 1 GB RAM. Android 5.0+.',
    cover_image: '/covers/supertuxkart.svg'
  }
];

for (const g of games) {
  const categoryId = await catId(g.category);
  const linkTarget = g.download_url ?? null;
  let linkStatus = 'unchecked';
  if (linkTarget) linkStatus = (await headOk(linkTarget)) ? 'ok' : 'broken';
  await client.query(
    `INSERT INTO gameverse.games
       (title, slug, description, long_description, category_id, platforms, game_type, play_kind, engine, play_url,
        download_url, download_assets, cover_image, developer, license_type, source_note, version, file_size_bytes,
        released_at, requirements, instructions, status, link_status, link_checked_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,'published',$22, now())
     ON CONFLICT (slug) DO UPDATE SET
       title=EXCLUDED.title, description=EXCLUDED.description, long_description=EXCLUDED.long_description,
       category_id=EXCLUDED.category_id, platforms=EXCLUDED.platforms, game_type=EXCLUDED.game_type,
       play_kind=EXCLUDED.play_kind, engine=EXCLUDED.engine, download_url=EXCLUDED.download_url,
       download_assets=EXCLUDED.download_assets, cover_image=EXCLUDED.cover_image, developer=EXCLUDED.developer,
       license_type=EXCLUDED.license_type, source_note=EXCLUDED.source_note, version=EXCLUDED.version,
       file_size_bytes=EXCLUDED.file_size_bytes, released_at=EXCLUDED.released_at, requirements=EXCLUDED.requirements,
       instructions=EXCLUDED.instructions, link_status=EXCLUDED.link_status, link_checked_at=now(), updated_at=now()`,
    [
      g.title, g.slug, g.description, g.long_description, categoryId, g.platforms, g.game_type, g.play_kind ?? null,
      g.engine ?? null, null, g.download_url ?? null, JSON.stringify(g.download_assets ?? []), g.cover_image,
      g.developer, g.license_type, g.source_note, g.version ?? '', g.file_size_bytes ?? null,
      g.released_at ?? null, g.requirements ?? '', g.instructions ?? '', linkStatus
    ]
  );
  console.log('seeded', g.slug, linkTarget ? `link:${linkStatus}` : '(playable original)');
}

const counts = await client.query(`SELECT (SELECT count(*) FROM gameverse.games) g, (SELECT count(*) FROM gameverse.categories) c, (SELECT count(*) FROM gameverse.users) u`);
console.log('counts', counts.rows[0]);
await client.end();
console.log('seed complete');
