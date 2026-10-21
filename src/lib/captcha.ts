import crypto from 'crypto';
import { one, exec } from './db';

/* Built-in anti-bot challenge: server-rendered distorted SVG code, single-use, 5-minute TTL.
   Answer is stored hashed; verification consumes the row atomically.
   (Can be upgraded to Cloudflare Turnstile later by swapping verifyCaptcha — the call-sites stay.) */
const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no confusable chars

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
  const w = 170, h = 54;
  let parts = '';
  // noise lines
  for (let i = 0; i < 5; i++) {
    const y1 = crypto.randomInt(6, h - 6), y2 = crypto.randomInt(6, h - 6);
    parts += `<path d="M0 ${y1} Q ${w / 2} ${crypto.randomInt(0, h)} ${w} ${y2}" stroke="hsl(${crypto.randomInt(0, 360)},70%,60%)" stroke-width="1" fill="none" opacity="0.5"/>`;
  }
  // dots
  for (let i = 0; i < 26; i++) {
    parts += `<circle cx="${crypto.randomInt(0, w)}" cy="${crypto.randomInt(0, h)}" r="1.1" fill="hsl(${crypto.randomInt(0, 360)},70%,70%)" opacity="0.55"/>`;
  }
  // letters with per-glyph rotation/jitter
  code.split('').forEach((ch, i) => {
    const x = 16 + i * 30 + crypto.randomInt(-3, 3);
    const y = 36 + crypto.randomInt(-4, 4);
    const rot = crypto.randomInt(-24, 24);
    parts += `<text x="${x}" y="${y}" transform="rotate(${rot} ${x} ${y})" font-family="monospace" font-size="30" font-weight="700" fill="hsl(${crypto.randomInt(180, 320)},85%,72%)">${ch}</text>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="captcha"><rect width="${w}" height="${h}" rx="8" fill="#0b1122"/>${parts}</svg>`;
  return svg;
}
