import { inflateRawSync } from 'node:zlib';

/* Minimal ZIP reader for developer game builds (stored + deflate entries).
   No external dependencies; runs inside serverless memory limits.
   Security policy (spec §E): whitelist of web-game file types, path-traversal
   rejection, entry-count and size caps, mandatory index.html entry point, and
   blocking patterns for platform-credential access. Everything else is reported,
   not silently trusted — the report is shown to the admin reviewer. */

export type ZipEntry = { path: string; mime: string; size: number; data: Buffer };
export type ZipReport = {
  verdict: 'pass' | 'fail';
  reasons: string[];
  warnings: string[];
  files: number;
  totalBytes: number;
  entry: string;
  externalOrigins: string[];
};

export const MAX_ZIP_BYTES = 4 * 1024 * 1024;          // Vercel serverless body limit is 4.5MB
const MAX_ENTRIES = 300;
const MAX_TOTAL_UNCOMPRESSED = 25 * 1024 * 1024;
const MAX_SINGLE_FILE = 10 * 1024 * 1024;

const MIME: Record<string, string> = {
  html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8', json: 'application/json', xml: 'application/xml',
  txt: 'text/plain; charset=utf-8', md: 'text/plain; charset=utf-8',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
  webp: 'image/webp', svg: 'image/svg+xml', ico: 'image/x-icon', bmp: 'image/bmp',
  mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', m4a: 'audio/mp4',
  mp4: 'video/mp4', webm: 'video/webm',
  woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf',
  wasm: 'application/wasm', glb: 'model/gltf-binary', gltf: 'model/gltf+json',
  manifest: 'application/manifest+json', webmanifest: 'application/manifest+json'
};
const ALLOWED_EXT = new Set(Object.keys(MIME));

/* Patterns that must never appear in an uploaded build (platform credential access). */
const BLOCKED_PATTERNS: [RegExp, string][] = [
  [/gv_session/i, 'references the GameVerse session cookie'],
  [/document\s*\.\s*cookie/i, 'reads or writes browser cookies'],
  [/gameverse\.[a-z-]+\.vercel\.app\/api/i, 'calls GameVerse internal APIs'],
  [/api\.brevo\.com/i, 'references the mail provider API']
];

const ext = (p: string) => (p.includes('.') ? p.slice(p.lastIndexOf('.') + 1).toLowerCase() : '');

export function parseZip(buf: Buffer): { entries: ZipEntry[]; report: ZipReport } {
  const report: ZipReport = { verdict: 'pass', reasons: [], warnings: [], files: 0, totalBytes: 0, entry: '', externalOrigins: [] };
  const fail = (why: string): { entries: ZipEntry[]; report: ZipReport } => {
    report.verdict = 'fail';
    report.reasons.push(why);
    return { entries: [], report };
  };
  if (buf.length > MAX_ZIP_BYTES) return fail(`ZIP exceeds the ${MAX_ZIP_BYTES / 1048576}MB upload limit.`);

  // Locate End Of Central Directory record (scan backwards for 0x06054b50).
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return fail('Not a valid ZIP archive (EOCD record not found).');
  const count = buf.readUInt16LE(eocd + 10);
  const cdOffset = buf.readUInt32LE(eocd + 16);
  if (count > MAX_ENTRIES) return fail(`Too many files (${count} > ${MAX_ENTRIES}).`);
  if (cdOffset >= buf.length) return fail('Corrupt ZIP central directory offset.');

  const raw: { path: string; data: Buffer }[] = [];
  let total = 0;
  let p = cdOffset;
  for (let n = 0; n < count; n++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) return fail('Corrupt ZIP central directory entry.');
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const uncompSize = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOff = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString('utf8');
    p += 46 + nameLen + extraLen + commentLen;

    const isDir = name.endsWith('/');
    // Path safety: no traversal, no absolute paths, no backslashes or control chars.
    if (!isDir && (/^\//.test(name) || name.split('/').includes('..') || name.includes('\\') || /[\x00-\x1f]/.test(name))) {
      return fail(`Unsafe path in archive: ${name}`);
    }
    if (isDir) continue;
    if (uncompSize > MAX_SINGLE_FILE || uncompSize === 0xffffffff) return fail(`File too large or ZIP64 unsupported: ${name}`);
    const e = ext(name);
    if (!ALLOWED_EXT.has(e)) return fail(`Disallowed file type ".${e}" (${name}). Only web-game assets are accepted.`);

    if (localOff + 30 > buf.length || buf.readUInt32LE(localOff) !== 0x04034b50) return fail(`Corrupt local header for ${name}`);
    const lNameLen = buf.readUInt16LE(localOff + 26);
    const lExtraLen = buf.readUInt16LE(localOff + 28);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    const comp = buf.subarray(dataStart, dataStart + compSize);
    let data: Buffer;
    try {
      data = method === 0 ? Buffer.from(comp) : method === 8 ? inflateRawSync(comp) : (() => { throw new Error('method'); })();
    } catch {
      return fail(`Unsupported or corrupt compression for ${name}`);
    }
    if (data.length !== uncompSize) return fail(`Size mismatch for ${name} (possible ZIP bomb).`);
    total += data.length;
    if (total > MAX_TOTAL_UNCOMPRESSED) return fail('Uncompressed total exceeds 25MB.');
    raw.push({ path: name, data });
  }

  // Normalize a single top-level folder (very common: build/game.zip → game/index.html).
  const tops = new Set(raw.map((r) => r.path.split('/')[0]));
  let files = raw;
  if (tops.size === 1 && !raw.some((r) => r.path === 'index.html')) {
    const top = [...tops][0];
    if (raw.every((r) => r.path.startsWith(`${top}/`)) && raw.some((r) => r.path === `${top}/index.html`)) {
      files = raw.map((r) => ({ path: r.path.slice(top.length + 1), data: r.data }));
    }
  }
  if (!files.some((r) => r.path === 'index.html')) return fail('No index.html entry point at the archive root.');
  if (files.some((r) => r.path.startsWith('__gv__/'))) return fail('The __gv__/ directory is reserved for platform assets.');

  // Content scan of text assets.
  const origins = new Set<string>();
  for (const f of files) {
    const e = ext(f.path);
    if (!['html', 'htm', 'js', 'mjs', 'css', 'json', 'svg', 'xml', 'txt'].includes(e)) continue;
    let text: string;
    try { text = f.data.toString('utf8'); } catch { continue; }
    for (const [re, why] of BLOCKED_PATTERNS) {
      if (re.test(text)) return fail(`Blocked pattern in ${f.path}: ${why}.`);
    }
    for (const m of text.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)) {
      const host = m[1].toLowerCase();
      if (!host.includes('www.w3.org') && !host.includes('schema.org')) origins.add(host);
    }
  }

  const entries: ZipEntry[] = files.map((f) => ({ path: f.path, mime: MIME[ext(f.path)] ?? 'application/octet-stream', size: f.data.length, data: f.data }));
  report.files = entries.length;
  report.totalBytes = total;
  report.entry = 'index.html';
  report.externalOrigins = [...origins].slice(0, 20);
  if (origins.size > 0) report.warnings.push(`Build references external origins: ${[...origins].slice(0, 8).join(', ')} — reviewer must confirm they are permitted CDNs/SDKs.`);
  return { entries, report };
}

/* Screenshot upload validation (cover art for a submission). */
export const IMAGE_MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
export function checkImage(buf: Buffer, name: string): { mime: string } | { error: string } {
  const e = ext(name);
  const mime = IMAGE_MIME[e];
  if (!mime) return { error: 'Screenshot must be PNG, JPG or WebP.' };
  if (buf.length > 1.5 * 1024 * 1024) return { error: 'Screenshot exceeds 1.5MB.' };
  const okSig =
    (e === 'png' && buf[0] === 0x89 && buf[1] === 0x50) ||
    (e === 'webp' && buf.subarray(0, 4).toString() === 'RIFF') ||
    ((e === 'jpg' || e === 'jpeg') && buf[0] === 0xff && buf[1] === 0xd8);
  if (!okSig) return { error: 'File content does not match its image extension.' };
  return { mime };
}
