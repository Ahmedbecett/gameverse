/* GameVerse smoke test — run against any deployment URL.
   usage: node tools/smoke.mjs https://gameverse-henna.vercel.app */
const BASE = (process.argv[2] || process.env.SMOKE_URL || '').replace(/\/$/, '');
if (!BASE) {
  console.error('usage: node tools/smoke.mjs <base-url>');
  process.exit(1);
}

let pass = 0;
let fail = 0;
const ok = (name, cond, extra = '') => {
  if (cond) {
    pass++;
    console.log('PASS', name);
  } else {
    fail++;
    console.log('FAIL', name, extra);
  }
};

const get = async (path, headers = {}) => {
  const r = await fetch(BASE + path, { redirect: 'manual', headers });
  const buf = await r.arrayBuffer();
  return { status: r.status, headers: r.headers, body: Buffer.from(buf), text: Buffer.from(buf).toString('utf8') };
};

/* ---- static assets: the 2026-10-29 cover-art regression ---- */
const covers = [
  '/covers/dune-duel.jpg',
  '/covers/memory-grid.png',
  '/covers/supertux.png',
  '/covers/shadow-dash.jpg',
  '/covers/osu-lazer.jpg'
];
for (const c of covers) {
  const r = await get(c);
  ok(`cover art serves 200: ${c}`, r.status === 200 && /^image\//.test(r.headers.get('content-type') ?? ''), `got ${r.status} ${r.headers.get('content-type')}`);
}
ok('/favicon.ico serves an icon', (await get('/favicon.ico')).status === 200);
ok('/icons/icon-192.png serves', (await get('/icons/icon-192.png')).status === 200);
{
  const m = await get('/manifest.webmanifest');
  let parsed = false;
  try {
    parsed = Boolean(JSON.parse(m.text).icons?.length);
  } catch {
    parsed = false;
  }
  ok('/manifest.webmanifest parses with icons', m.status === 200 && parsed);
}

/* ---- pages ---- */
for (const p of ['/', '/games', '/downloads', '/original-games', '/privacy', '/terms', '/about', '/support']) {
  ok(`page 200: ${p}`, (await get(p)).status === 200);
}
ok('/sponsored-banner removed (404)', (await get('/sponsored-banner')).status === 404);
ok('/robots.txt 200 and blocks admin', (await get('/robots.txt')).text.includes('/admin'));
{
  const s = await get('/sitemap.xml');
  ok('/sitemap.xml 200 and lists games', s.status === 200 && s.text.includes('/games/'));
}
{
  const a = await get('/ads.txt');
  ok('/ads.txt honest (200 with pub- or 404)', a.status === 404 || (a.status === 200 && a.text.includes('pub-')));
}

/* ---- removed ad hosts must never come back ---- */
const home = (await get('/', { Cookie: 'gv_consent=granted' })).text;
for (const dead of ['data527.click', 'asiafilm.org', 'uplcm.com', 'js/responsive.js']) {
  ok(`removed ad host absent: ${dead}`, !home.includes(dead));
}
ok('content is not covered by an ad gate', !home.includes('min-h-[92svh]'));

/* ---- ad-free surfaces ---- */
for (const p of ['/play/dune-duel', '/login']) {
  const body = (await get(p, { Cookie: 'gv_consent=granted' })).text;
  ok(`no ad markup on ${p}`, !body.includes('adsbygoogle') && !body.includes('cdn.axiomads.io') && !body.includes('data-perch-space'));
}

/* ---- security headers ---- */
{
  const h = (await get('/')).headers;
  ok('X-Content-Type-Options: nosniff', h.get('x-content-type-options') === 'nosniff');
  ok('Referrer-Policy set', Boolean(h.get('referrer-policy')));
  ok('Content-Security-Policy set', Boolean(h.get('content-security-policy')));
  ok('X-Frame-Options set', Boolean(h.get('x-frame-options')));
  ok('HSTS set', Boolean(h.get('strict-transport-security')));
}

console.log(`\n${pass} passed, ${fail} failed → ${BASE}`);
process.exit(fail === 0 ? 0 : 1);
