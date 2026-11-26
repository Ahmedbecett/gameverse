/* Checks bundled artwork and engines; DATABASE_URL adds a read-only audit of published rows.
   Network cover checks are deliberately not run: unreachable is not proof of a broken image.

   2026-11-26: also enforces the cover-art contract that the audit showed we were
   breaking everywhere — every cover the catalogue serves must be <= 260 KB and
   16:9 within a small tolerance. Older paths a migration superseded stay on disk
   (old links and cached clients must never 404) but are exempt from the size and
   ratio rules. Run it in CI (`npm run audit`) so a 2 MB PNG cannot come back. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import pg from 'pg';
const publicRoot = resolve('public');
function localExists(path) {
  const full = resolve(publicRoot, '.' + path);
  return full.startsWith(publicRoot + sep) && existsSync(full);
}
const files = ['scripts/seed.mjs', ...readdirSync('migrations').filter(f => f.endsWith('.sql')).map(f => `migrations/${f}`)];
const migrationFiles = readdirSync('migrations').filter(f => f.endsWith('.sql'));

/* --- cover-art contract: size + aspect ratio of every cover we actually ship --- */
const MAX_COVER_BYTES = 260 * 1024;
const RATIO_TOLERANCE = 0.06;
const imageSize = (full) => {
  const b = readFileSync(full);
  if (b.slice(0, 8).toString('hex') === '89504e470d0a1a0a') return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      const len = b.readUInt16BE(i + 2);
      if (!len) break;
      i += 2 + len;
    }
  }
  if (b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP') {
    const fmt = b.slice(12, 16).toString();
    if (fmt === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    if (fmt === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  }
  return null; // svg: vector, ratio is authored, skip
};
/* Paths retired by a migration (old_path) are historical: they must keep resolving
   on disk (a cached client or an old link must never hit a 404) but must not be the
   value a row points at any more — that is what the migrations enforce. */
const retired = new Set();
for (const f of migrationFiles) {
  const sql = readFileSync(`migrations/${f}`, 'utf8');
  for (const m of sql.matchAll(/\('(?:[a-z0-9-]+)',\s*'\/covers\/([a-zA-Z0-9_.-]+)'|\('\/covers\/([a-zA-Z0-9_.-]+)'/g)) retired.add(`/covers/${m[1] ?? m[2]}`);
}
const covers = new Set();
for (const file of files) for (const m of readFileSync(file, 'utf8').matchAll(/\/covers\/[a-zA-Z0-9_.-]+/g)) covers.add(m[0]);
let errors = 0;
/* Any path a shipped file mentions must exist — retired or not (no broken images). */
for (const cover of covers) if (!localExists(cover)) { console.error('Missing bundled cover:', cover); errors++; }

/* Contract checks apply to the current (non-retired) art only. */
const current = new Set([...covers].filter((c) => !retired.has(c)));
for (const cover of current) {
  const full = resolve(publicRoot, '.' + cover);
  if (!existsSync(full)) continue;
  const size = statSync(full).size;
  if (size > MAX_COVER_BYTES) { console.error(`Cover too heavy (${(size / 1024) | 0} KB > ${MAX_COVER_BYTES / 1024} KB):`, cover); errors++; }
  const dims = imageSize(full);
  if (dims) {
    const [w, h] = dims;
    if (Math.abs(w / h - 16 / 9) > RATIO_TOLERANCE) { console.error(`Cover not 16:9 (${w}x${h}):`, cover); errors++; }
  }
  const twin = cover.replace(/\.(png|jpe?g)$/i, '.webp');
  if (twin !== cover && existsSync(resolve(publicRoot, '.' + twin))) {
    console.error('Unoptimised cover served while a webp twin exists:', cover); errors++;
  }
}
/* Every card <img> must go through GameCover (missing file -> fallback, never a broken icon). */
for (const f of ['src/components/games/GameCard.tsx']) {
  if (!readFileSync(f, 'utf8').includes('GameCover')) { console.error(`${f}: cover <img> must use GameCover`); errors++; }
}
const canvas = readFileSync('src/components/games/GameCanvas.tsx', 'utf8');
const engines = readdirSync('src/games/engines').filter(f => f.endsWith('.ts')).map(f => f.slice(0, -3));
for (const engine of engines) if (!canvas.includes(`'${engine}':`) && !canvas.includes(`${engine}:`)) { console.error('Unregistered engine:', engine); errors++; }
console.log(`Checked ${covers.size} bundled cover paths (${current.size} current, ${retired.size} historical) and ${engines.length} engine registrations.`);
if (process.env.DATABASE_URL) {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  try {
    await client.connect();
    const { rows } = await client.query("SELECT slug, cover_image, game_type, play_kind, engine, play_url, download_url, download_assets FROM gameverse.games WHERE status='published' ORDER BY slug");
    for (const g of rows) {
      const issues = [];
      if (!g.cover_image?.trim()) issues.push('missing cover');
      else if (g.cover_image.startsWith('/') && !localExists(g.cover_image)) issues.push('missing local cover');
      else if (!g.cover_image.startsWith('/') && !/^https:\/\//i.test(g.cover_image)) issues.push('invalid cover URL');
      if (g.game_type !== 'download' && g.play_kind === 'original' && !engines.includes(g.engine)) issues.push('unknown engine');
      if (g.game_type !== 'download' && g.play_kind === 'external' && !g.play_url) issues.push('missing play URL');
      if (g.game_type !== 'download' && !['external', 'original'].includes(g.play_kind)) issues.push('missing play kind');
      if (g.game_type !== 'play' && !g.download_url && !(Array.isArray(g.download_assets) && g.download_assets.length)) issues.push('missing download source');
      if (issues.length) { console.error(`${g.slug}: ${issues.join(', ')}`); errors++; }
    }
    console.log(`Checked ${rows.length} published database games. External URLs require separate verification.`);
  } finally { await client.end(); }
} else console.log('DATABASE_URL not set: live database catalog not checked.');
if (errors) process.exitCode = 1;
