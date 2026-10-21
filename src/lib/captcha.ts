import crypto from 'crypto';
import { one, exec } from './db';

/* Built-in anti-bot challenge: server-rendered distorted SVG code, single-use, 5-minute TTL.
   Answer is stored hashed; verification consumes the row atomically.
   (Can be upgraded to Cloudflare Turnstile later by swapping verifyCaptcha — the call-sites stay.) */
const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
/* Distinguishable glyphs only (no I/O/Q/S/5/0/1 confusables in dot-matrix). */
const ALPHABET = 'ABDEFGHJKLMNPRTUVWXYZ2346789';

/* 3x5 dot-matrix font — rendered as circles so the answer never exists as text in the DOM. */
const FONT: Record<string, string[]> = {
  A: ['010', '101', '111', '101', '101'], B: ['110', '101', '110', '101', '110'], D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '111', '100', '111'], F: ['111', '100', '111', '100', '100'], G: ['111', '100', '101', '101', '111'],
  H: ['101', '101', '111', '101', '101'], J: ['001', '001', '001', '101', '111'], K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'], M: ['101', '111', '111', '101', '101'], N: ['110', '101', '101', '101', '101'],
  P: ['110', '101', '110', '100', '100'], R: ['110', '101', '110', '101', '101'], T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'], V: ['101', '101', '101', '101', '010'], W: ['101', '101', '111', '111', '101'],
  X: ['101', '101', '010', '101', '101'], Y: ['101', '101', '111', '010', '010'], Z: ['111', '001', '010', '100', '111'],
  2: ['110', '001', '010', '100', '111'], 3: ['111', '001', '111', '001', '111'], 4: ['101', '101', '111', '001', '001'],
  6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '001', '001', '001'], 8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111']
};

export async function createCaptcha(): Promise<{ id: string; svg: string }> {
  let code = '';
  for (let i = 0; i < 5; i++) code += ALPHABET[crypto.randomInt(0, ALPHABET.length)];
  const id = crypto.randomUUID();
  await exec(
    `INSERT INTO gameverse.captchas (id, answer_hash, expires_at) VALUES ($1, $2, now() + interval '5 minutes')`,
    [id, sha(code.toLowerCase())]
  );
  return { id, svg: renderSvg(code) };
}

export async function consumeCaptcha(id: string, answer: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(id ?? '') || !answer) return false;
  const row = await one<{ id: string }>(
    `UPDATE gameverse.captchas SET used_at = now()
      WHERE id = $1 AND answer_hash = $2 AND used_at IS NULL AND expires_at > now()
      RETURNING id`,
    [id, sha(String(answer).trim().toLowerCase())]
  );
  return Boolean(row);
}

function renderSvg(code: string): string {
  const w = 190, h = 60;
  let parts = '';
  for (let i = 0; i < 5; i++) {
    const y1 = crypto.randomInt(6, h - 6), y2 = crypto.randomInt(6, h - 6);
    parts += `<path d="M0 ${y1} Q ${w / 2} ${crypto.randomInt(0, h)} ${w} ${y2}" stroke="hsl(${crypto.randomInt(0, 360)},70%,55%)" stroke-width="1" fill="none" opacity="0.45"/>`;
  }
  for (let i = 0; i < 30; i++) {
    parts += `<circle cx="${crypto.randomInt(0, w)}" cy="${crypto.randomInt(0, h)}" r="1.2" fill="hsl(${crypto.randomInt(0, 360)},70%,70%)" opacity="0.5"/>`;
  }
  code.split('').forEach((ch, i) => {
    const glyph = FONT[ch] ?? FONT.A;
    const ox = 14 + i * 34 + crypto.randomInt(-2, 2);
    const oy = 9 + crypto.randomInt(-2, 2);
    const rot = crypto.randomInt(-14, 14);
    const hue = crypto.randomInt(170, 330);
    let dots = '';
    glyph.forEach((row, ry) => {
      row.split('').forEach((bit, rx) => {
        if (bit === '1') {
          const cx = ox + rx * 8 + crypto.randomInt(-1, 1);
          const cy = oy + ry * 8 + crypto.randomInt(-1, 1);
          dots += `<circle cx="${cx}" cy="${cy}" r="${(2.6 + crypto.randomInt(0, 10) / 10).toFixed(1)}" fill="hsl(${hue},85%,70%)"/>`;
        }
      });
    });
    parts += `<g transform="rotate(${rot} ${ox + 10} ${oy + 18})">${dots}</g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="captcha"><rect width="${w}" height="${h}" rx="8" fill="#0b1122"/>${parts}</svg>`;
}
