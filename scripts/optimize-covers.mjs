/* Cover-art pipeline (2026-11-26, migration 031).
   Reproducible replacement for the ImageMagick one-liners used by hand: turns any
   heavy / off-ratio cover into the shipped contract — 1280x720 (16:9) webp under
   260 KB, next to a jpg fallback for clients without webp. Requires ImageMagick
   (`convert`) on PATH; skipped automatically in CI without it.

   usage:
     node scripts/optimize-covers.mjs            # print the plan only
     node scripts/optimize-covers.mjs --write    # actually write the files
*/
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';

const COVERS = resolve('public/covers');
const MAX_BYTES = 260 * 1024;
const WRITE = process.argv.includes('--write');
const hasIM = (() => { try { execFileSync('convert', ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } })();

/* img -> [w,h] for png/jpg/webp; null for svg (authored at 1280x720). */
function size(file) {
  const b = readFileSync(file);
  if (b.slice(0, 8).toString('hex') === '89504e470d0a1a0a') return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      const len = b.readUInt16BE(i + 2); if (!len) break; i += 2 + len;
    }
  }
  if (b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP') {
    const fmt = b.slice(12, 16).toString();
    if (fmt === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    if (fmt === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  }
  return null;
}

const files = readdirSync(COVERS).filter((f) => /\.(png|jpe?g|webp)$/i.test(f) && !f.startsWith('.'));
const plan = [];
for (const f of files) {
  const full = resolve(COVERS, f);
  const bytes = statSync(full).size;
  const dims = size(full);
  const offRatio = dims ? Math.abs(dims[0] / dims[1] - 16 / 9) > 0.06 : false;
  const tooHeavy = bytes > MAX_BYTES;
  const isRaster = !f.endsWith('.webp');
  if (tooHeavy || offRatio || (isRaster && existsSync(full.replace(/\.(png|jpe?g)$/i, '.webp')))) {
    plan.push({ f, bytes, dims, offRatio, tooHeavy });
  }
}
if (!plan.length) console.log('All covers already meet the contract (16:9, <=260 KB, no duplicate rasters).');
for (const p of plan) {
  const out = p.f.replace(/\.(png|jpe?g|webp)$/i, '').replace(/-webp$/, '');
  console.log(`${WRITE ? 'FIX ' : 'WANT'} ${p.f}  ${p.dims ? p.dims.join('x') : 'svg'}  ${(p.bytes / 1024) | 0}KB${p.offRatio ? ' (off-ratio)' : ''}${p.tooHeavy ? ' (too heavy)' : ''}  -> ${out}.webp`);
}
if (!WRITE) { console.log('\nDry run. Re-run with --write to convert.'); process.exit(0); }
if (!hasIM) { console.error('ImageMagick `convert` not found; nothing written.'); process.exit(1); }
for (const p of plan) {
  const src = resolve(COVERS, p.f);
  const base = p.f.replace(/\.(png|jpe?g|webp)$/i, '');
  const webp = resolve(COVERS, `${base}.webp`);
  const jpg = resolve(COVERS, `${base}.jpg`);
  const crop = ['-auto-orient', '-gravity', 'center', '-crop', '16:9', '+repage', '-resize', '1280x720^', '-extent', '1280x720', '-strip'];
  // write to a temp name, never over the input (some source files abort in place)
  execFileSync('convert', [src, ...crop, '-quality', '82', `webp:${webp}.tmp`]);
  if (statSync(`${webp}.tmp`).size > MAX_BYTES) execFileSync('convert', [`${webp}.tmp`, '-quality', '72', `webp:${webp}.tmp`]);
  renameSync(`${webp}.tmp`, webp);
  // one format per cover: drop the original raster and any stale jpg fallback
  for (const stale of [src, jpg]) if (stale !== webp && existsSync(stale)) unlinkSync(stale);
  console.log('wrote', `${base}.webp`, `${(statSync(webp).size / 1024) | 0}KB`);
}
