/* Checks bundled artwork and engines; DATABASE_URL adds a read-only audit of published rows.
   Network cover checks are deliberately not run: unreachable is not proof of a broken image. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import pg from 'pg';
const publicRoot = resolve('public');
function localExists(path) {
  const full = resolve(publicRoot, '.' + path);
  return full.startsWith(publicRoot + sep) && existsSync(full);
}
const files = ['scripts/seed.mjs', ...readdirSync('migrations').filter(f => f.endsWith('.sql')).map(f => `migrations/${f}`)];
const covers = new Set();
for (const file of files) for (const m of readFileSync(file, 'utf8').matchAll(/\/covers\/[a-zA-Z0-9_.-]+/g)) covers.add(m[0]);
let errors = 0;
for (const cover of covers) if (!localExists(cover)) { console.error('Missing bundled cover:', cover); errors++; }
const canvas = readFileSync('src/components/games/GameCanvas.tsx', 'utf8');
const engines = readdirSync('src/games/engines').filter(f => f.endsWith('.ts')).map(f => f.slice(0, -3));
for (const engine of engines) if (!canvas.includes(`'${engine}':`) && !canvas.includes(`${engine}:`)) { console.error('Unregistered engine:', engine); errors++; }
console.log(`Checked ${covers.size} bundled cover paths and ${engines.length} engine registrations.`);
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
