/* Fetch official/community screenshots from Wikimedia Commons (free licenses only),
   store locally in public/screenshots/, write attribution into games.screenshots jsonb. */
const fs = require('fs'), path = require('path');
const { Pool } = require('pg');
const DIR = path.join(process.cwd(), 'public', 'screenshots');
const TARGETS = [
  ['freeciv', 'Freeciv screenshot'], ['battle-for-wesnoth', 'The Battle for Wesnoth screenshot'],
  ['supertux', 'Supertux screenshot'], ['supertuxkart', 'SuperTuxKart screenshot'],
  ['teeworlds', 'Teeworlds screenshot'], ['xonotic', 'Xonotic screenshot'],
  ['openttd', 'OpenTTD screenshot'], ['0-ad', '0 A.D. game screenshot'],
  ['hedgewars', 'Hedgewars screenshot'], ['cataclysm-dda', 'Cataclysm Dark Days Ahead screenshot'],
  ['luanti', 'Minetest screenshot'], ['openra', 'OpenRA screenshot'], ['warzone-2100', 'Warzone 2100 screenshot'],
  ['unciv', 'Unciv screenshot'], ['osu-lazer', 'osu! video game screenshot'], ['dungeon-crawl-stone-soup', 'Dungeon Crawl Stone Soup screenshot'],
  ['veloren', 'Veloren screenshot'], ['mindustry', 'Mindustry screenshot']
];
const ua = { headers: { 'User-Agent': 'GameVerse-catalog/1.0 (attribution-preserving bot)' } };
const OK_LICENSE = /CC0|CC-BY|CC BY|Public domain|GFDL|GPL|Free Art/i;
(async () => {
  fs.mkdirSync(DIR, { recursive: true });
  const p = new Pool({ connectionString: process.env.DATABASE_URL || process.env.GV_DB_URL });
  for (const [slug, term] of TARGETS) {
    try {
      const api = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=${encodeURIComponent(term + ' filetype:bitmap')}&gsrnamespace=6&gsrlimit=10&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=1024`;
      const j = await (await fetch(api, ua)).json();
      const pages = Object.values(j.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
      const items = [];
      for (const pg of pages) {
        if (items.length >= 2) break;
        const ii = pg.imageinfo?.[0]; if (!ii) continue;
        if (!/image\/(jpeg|png)/.test(ii.mime || '')) continue;
        if ((ii.width || 0) < 800) continue;
        const md = ii.extmetadata || {};
        const lic = (md.LicenseShortName?.value || md.License?.value || '').replace(/<[^>]+>/g, '');
        if (!OK_LICENSE.test(lic)) continue;
        const credit = (md.Artist?.value || '').replace(/<[^>]+>/g, '').slice(0, 120);
        const file = `${slug}-${items.length + 1}.jpg`;
        const r = await fetch(ii.thumburl || ii.url, ua);
        if (!r.ok) continue;
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length < 20000 || buf.length > 2500000) continue;
        if (!(buf[0] === 0xff && buf[1] === 0xd8) && !(buf[0] === 0x89 && buf[1] === 0x50)) continue;
        fs.writeFileSync(path.join(DIR, file), buf);
        items.push({ path: `/screenshots/${file}`, credit: credit || 'Wikimedia Commons', license: lic || 'see source', source: ii.descriptionurl || ii.url });
      }
      if (items.length) {
        await p.query('UPDATE gameverse.games SET screenshots=$1, updated_at=now() WHERE slug=$2', [JSON.stringify(items), slug]);
        console.log('OK  ', slug, items.length, 'shots');
      } else console.log('skip', slug, '(no suitable free-license image)');
    } catch (e) { console.log('err ', slug, e.message.slice(0, 60)); }
  }
  await p.end();
})();
