/* Deterministic, local cover art for real catalogue rows.
   The catalogue data (titles, categories, platforms) stays untouched; this only
   replaces blank/generic thumbnail files with a crisp vector cover generated
   from the same real row. Data URLs avoid an extra network request per card. */

type CoverGame = {
  slug: string;
  title: string;
  category_name?: string | null;
  game_type?: string | null;
  platforms?: string[] | null;
  cover_image?: string | null;
};

const PALETTES = [
  { deep: '#070a1a', from: '#121a45', to: '#3b125f', glow: '#38bdf8', accent: '#a855f7' },
  { deep: '#050b1c', from: '#0b2545', to: '#1d1b5c', glow: '#22d3ee', accent: '#8b5cf6' },
  { deep: '#080817', from: '#251047', to: '#0d335c', glow: '#818cf8', accent: '#38bdf8' },
  { deep: '#070d1c', from: '#12324f', to: '#351464', glow: '#60a5fa', accent: '#c084fc' },
  { deep: '#060a18', from: '#0f2b3d', to: '#2a1156', glow: '#2dd4bf', accent: '#818cf8' },
  { deep: '#090818', from: '#1e1746', to: '#0d2c55', glow: '#a78bfa', accent: '#38bdf8' }
] as const;

function hash(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function xml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function titleLines(title: string): string[] {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return ['GameVerse'];
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const piece = word.length > 20 ? `${word.slice(0, 19)}…` : word;
    if (!current) current = piece;
    else if (`${current} ${piece}`.length <= 20) current += ` ${piece}`;
    else { lines.push(current); current = piece; }
  }
  if (current) lines.push(current);
  if (lines.length > 2) {
    lines.length = 2;
    lines[1] = lines[1].length > 18 ? `${lines[1].slice(0, 17)}…` : `${lines[1]}…`;
  }
  return lines;
}

/** Returns a compact data-URL SVG, safe for <img src> and CSS url(). */
export function gameCover(g: CoverGame): string {
  const palette = PALETTES[hash(g.slug || g.title) % PALETTES.length];
  const lines = titleLines(g.title);
  const size = lines.length === 1 ? 88 : 72;
  const startY = lines.length === 1 ? 386 : 340;
  const category = (g.category_name || (g.game_type === 'download' ? 'Official download' : 'Instant play')).toUpperCase();
  const action = g.game_type === 'download'
    ? (g.platforms?.includes('Android') ? 'PC · ANDROID · MAC' : 'OFFICIAL DOWNLOAD')
    : 'PLAY IN YOUR BROWSER';
  const labelWidth = Math.min(360, Math.max(190, category.length * 17));
  const tspans = lines
    .map((line, i) => `<tspan x="72" dy="${i === 0 ? 0 : Math.round(size * 1.08)}">${xml(line)}</tspan>`)
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675">
<defs>
<linearGradient id="b" x2="1" y2="1"><stop stop-color="${palette.from}"/><stop offset="1" stop-color="${palette.to}"/></linearGradient>
<radialGradient id="g" cx=".78" cy=".18" r=".85"><stop stop-color="${palette.glow}" stop-opacity=".75"/><stop offset=".55" stop-color="${palette.accent}" stop-opacity=".22"/><stop offset="1" stop-color="${palette.accent}" stop-opacity="0"/></radialGradient>
<linearGradient id="l"><stop stop-color="${palette.glow}"/><stop offset="1" stop-color="${palette.accent}"/></linearGradient>
</defs>
<rect width="1200" height="675" fill="${palette.deep}"/><rect width="1200" height="675" fill="url(#b)"/><rect width="1200" height="675" fill="url(#g)"/>
<path d="M740-80 1280 90v585h-340z" fill="#fff" opacity=".05"/><path d="M880-40 1280 150v525h-200z" fill="${palette.accent}" opacity=".1"/>
<circle cx="1035" cy="330" r="180" fill="none" stroke="${palette.glow}" stroke-opacity=".24" stroke-width="2"/><circle cx="1035" cy="330" r="126" fill="none" stroke="${palette.accent}" stroke-opacity=".32" stroke-width="2" stroke-dasharray="10 14"/><circle cx="1035" cy="330" r="74" fill="#fff" opacity=".06"/>
<path d="m1014 292 68 38-68 38z" fill="#fff" opacity=".92"/>
<g font-family="Segoe UI,system-ui,sans-serif">
<rect x="56" y="46" width="${labelWidth}" height="52" rx="26" fill="#060913" fill-opacity=".68" stroke="url(#l)" stroke-opacity=".7"/>
<text x="80" y="80" fill="#eef2ff" font-size="25" font-weight="700">${xml(category)}</text>
<text x="72" y="${startY}" fill="#fff" font-size="${size}" font-weight="800">${tspans}</text>
<rect x="72" y="${startY + (lines.length === 1 ? 52 : 92)}" width="330" height="6" rx="3" fill="url(#l)"/>
<text x="72" y="604" fill="#dbe4ff" font-size="24" font-weight="700">GAMEVERSE</text>
<text x="72" y="638" fill="#a9b6df" font-size="19">${xml(action)} · REAL GAMES</text>
</g></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)
    .replace(/'/g, '%27')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29')}`;
}
