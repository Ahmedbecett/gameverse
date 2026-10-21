/* GameVerse end-to-end suite (owner rule: browsing public, playing/downloading gated).
   Common: all content pages + APIs. Anon extras: play gate panel, 401 on download log.
   Authed extras (TEST_COOKIE=gv_session=…): engines serve canvas, profile opens.
   usage: node tests/run.mjs <base-url> */
const BASE = (process.argv[2] || process.env.TEST_URL || '').replace(/\/$/, '');
if (!BASE) { console.error('usage: node tests/run.mjs <base-url>'); process.exit(1); }
const COOKIE = process.env.TEST_COOKIE ?? '';
const AUTHED = COOKIE !== '';
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name); } };

async function get(path, extraHeaders = {}) {
  const headers = { ...extraHeaders };
  if (COOKIE) headers.Cookie = headers.Cookie ? `${COOKIE}; ${headers.Cookie}` : COOKIE;
  const r = await fetch(BASE + path, { redirect: 'manual', headers });
  return { status: r.status, text: await r.text(), headers: r.headers };
}
async function post(path, body, extraHeaders = {}) {
  const headers = { 'Content-Type': 'application/json', ...extraHeaders };
  if (COOKIE) headers.Cookie = COOKIE;
  const r = await fetch(BASE + path, { method: 'POST', headers, body: JSON.stringify(body) });
  return { status: r.status, text: await r.text() };
}

/* ---------- entry & public surface ---------- */
const login = await get('/login');
if (AUTHED) ok('login redirects signed-in users home', login.status === 307);
else {
  ok('login gate 200 with email-only panel', login.status === 200 && login.text.includes('data-testid="login-gate"') && login.text.includes('data-testid="email-only-gate"'));
  ok('login gate mentions Brevo, no Google/phone', login.text.includes('Brevo') && !login.text.includes('Continue with Google') && !login.text.includes('Send SMS code'));
  const arLogin = await get('/login', { Cookie: 'gv_lang=ar' });
  ok('arabic rtl login', arLogin.text.includes('dir="rtl"') && arLogin.text.includes('lang="ar"'));
}
for (const p of ['/privacy', '/terms', '/copyright', '/partners', '/support']) ok(`public ${p}`, (await get(p)).status === 200);
ok('ads.txt live with publisher', (await get('/ads.txt')).text.includes('pub-6858364141205978'));
ok('robots blocks admin', (await get('/robots.txt')).text.includes('/admin'));
const sitemap = await get('/sitemap.xml');
ok('sitemap includes game pages', sitemap.status === 200 && sitemap.text.includes('/games/mindustry'));
const cap = await get('/api/captcha');
const capJ = JSON.parse(cap.text);
ok('captcha endpoint serves svg challenge', cap.status === 200 && capJ.id && capJ.svg.includes('<svg'));
ok('support validates input', (await post('/api/support', { name: 'A', email: 'not-an-email', message: 'short' })).status === 400);
ok('google oauth disabled (410)', (await post('/api/auth/session', { idToken: 'x'.repeat(20) })).status === 410);
ok('email otp requires captcha', (await post('/api/auth/email', { step: 'request', email: 'someone@gmail.com' })).status === 400);
ok('registration is gmail-only', (await post('/api/auth/email', { step: 'request', email: 'player@example.com', captchaId: capJ.id, captchaAnswer: capJ.answer })).status === 400);
ok('email otp wrong code rejected', [401, 429].includes((await post('/api/auth/email', { step: 'verify', email: 'player@gmail.com', code: '000000' })).status));
ok('admin stats requires auth', [401, 403, 307].includes((await get('/api/admin/stats')).status));

/* ---------- public browsing ---------- */
const home = await get('/');
ok('home 200 public', home.status === 200);
ok('home brand + seeded game', home.text.includes('GameVerse') && home.text.includes('Mindustry'));
ok('home real stats line', home.text.includes('data-testid="real-stats"'));
ok('home mockup panels', home.text.includes('data-testid="home-panels"'));
ok('home community banner', home.text.includes('data-testid="community-banner"'));
ok('home hero carousel (mockup)', home.text.includes('data-testid="hero-carousel"'));
ok('home three library rows', home.text.includes('(Play Online)') && home.text.includes('(Download)') && home.text.includes('(Original Games)'));
ok('footer four columns', home.text.includes('Quick links') && home.text.includes('Legal'));
ok('game cards carry real art', home.text.includes('/covers/memory-grid.png') && home.text.includes('/covers/mindustry.jpg'));
ok('real adsense unit wired (owner slot)', home.text.includes('adsbygoogle') && home.text.includes('6130970010') && home.text.includes('ca-pub-6858364141205978'));
ok('footer telegram channel with icon', home.text.includes('t.me/GameVerseGames') && home.text.includes('GameVerse | Play More'));

const games = await get('/games');
ok('library 200', games.status === 200);
ok('search finds Mindustry', (await get('/games?q=mindustry')).text.includes('Mindustry'));
ok('empty search state', (await get('/games?q=zzzqqxx')).text.includes('data-testid="empty-results"'));
ok('original cover art served', ((await get('/covers/memory-grid.png')).headers.get('content-type') ?? '').includes('image/'));
const sidebar = await get('/games?type=play');
ok('library sidebar layout', sidebar.status === 200 && sidebar.text.includes('data-testid="games-sidebar"'));
ok('library live/download split', sidebar.text.includes('Live Play Games') || sidebar.text.includes('الألعاب المباشرة'));
ok('category filter racing', (await get('/games?category=racing')).text.includes('SuperTuxKart') && (await get('/games?category=racing')).text.includes('Neon Lane'));
ok('action category filter', (await get('/games?category=action')).text.includes('GTA'));
ok('sandbox category filter', (await get('/games?category=sandbox')).text.includes('Minecraft'));

const gp = await get('/games/mindustry');
ok('game page 200', gp.status === 200);
ok('game page JSON-LD VideoGame', gp.text.includes('application/ld+json') && gp.text.includes('VideoGame'));
ok('game page license real', gp.text.includes('GPL-3.0'));
ok('game page canonical', gp.text.includes('rel="canonical"'));
ok('game page mockup tabs', gp.text.includes('data-testid="game-tabs"'));
ok('gta official-store page', (await get('/games/gta-san-andreas')).text.includes('Commercial — official store only'));

const dl = await get('/downloads');
ok('downloads 200 public', dl.status === 200);
ok('downloads real version', dl.text.includes('v160.7'));
ok('downloads link status badge', dl.text.includes('Link verified'));
ok('downloads grid layout', dl.text.includes('data-testid="downloads-grid"'));
ok('new oss games in downloads', dl.text.includes('Warzone 2100') && dl.text.includes('OpenRA'));
const lbPage = await get('/leaderboards');
ok('leaderboards page live', lbPage.status===200 && lbPage.text.includes('Shadow Dash'));
const lbApi = await get('/api/leaderboard?slug=shadow-dash');
ok('leaderboard api json', lbApi.status===200 && lbApi.text.includes('allTime'));
const pvRes = await post('/api/pageview', { path: '/qa-traffic' });
ok('pageview beacon accepted', pvRes.status===200);
const gpPage = await get('/games/shadow-dash');
ok('og image + share links', gpPage.text.includes('og:image') && gpPage.text.includes('wa.me') && gpPage.text.includes('twitter.com/intent') && gpPage.text.includes('t.me/share'));
ok('consent mode bootstrap', gpPage.text.includes("gtag('consent','default'"));
ok('hreflang alternates', gpPage.text.includes('hrefLang'));
const privPage = await get('/privacy');
ok('privacy mentions consent', privPage.status===200 && /consent/i.test(privPage.text));
ok('pixel wheels win+android real artifacts', dl.text.includes('Pixel Wheels') && dl.text.includes('Android (apk)') && dl.text.includes('Windows 64 (zip)'));
ok('brand-new oss games in downloads', dl.text.includes('osu!') && dl.text.includes('DevilutionX') && dl.text.includes('Cataclysm') && dl.text.includes('Open Surge'));
for (const [slug,title] of [['osu-lazer','osu!'],['devilutionx','DevilutionX'],['cataclysm-dda','Cataclysm'],['open-surge','Open Surge']]) {
  const g = await get('/games/'+slug);
  ok('new game page '+slug, g.status===200 && g.text.includes(title));
}
ok('unciv refreshed to 4.22.13', dl.text.includes('4.22.13'));
ok('direct artifact buttons present', dl.text.includes('Windows 64 (zip)') && dl.text.includes('Windows 64 installer (exe)'));

const origPage = await get('/original-games');
ok('originals 200 + legacy titles', origPage.status === 200 && ['Memory Grid', 'NumFuse', 'Pixel Trail', 'Neon Lane'].every((t) => origPage.text.includes(t)));
ok('originals featured banner', origPage.text.includes('data-testid="originals-featured"'));
ok('originals library lists the trio', origPage.text.includes('Shadow Dash') && origPage.text.includes('Jewel Quest') && origPage.text.includes('Nitro Street'));
for (const slug of ['shadow-dash', 'jewel-quest', 'nitro-street']) {
  const pg = await get(`/games/${slug}`);
  ok(`${slug} page 200 + studio credit`, pg.status === 200 && pg.text.includes('Ahmed Becetti'));
}
ok('trio cover art served', ((await get('/covers/shadow-dash.jpg')).headers.get('content-type') ?? '').includes('image/'));
ok('categories neon tiles', (await get('/categories')).text.includes('data-testid="category-tiles"'));
ok('search results rows', (await get('/search?q=mindustry')).text.includes('data-testid="results-count"'));
ok('support help center + form', (await get('/support')).text.includes('data-testid="support-form"'));
ok('news feed carries real studio events', (await get('/news')).text.includes('Partnership applications submitted'));
ok('copyright policy page', (await get('/copyright')).text.includes('Third-party games'));

/* ---------- gated actions ---------- */
const play = await get('/play/memory-grid');
if (AUTHED) {
  ok('play serves engine when signed in', play.status === 200 && play.text.includes('data-engine="memory-grid"'));
} else {
  ok('play gated for anon (email gate, no engine)', play.status === 200 && play.text.includes('data-testid="play-gate"') && !play.text.includes('data-engine="memory-grid"'));
}
ok('play page info + controls panels', play.text.includes('Game info') && play.text.includes('Controls'));
ok('download-only game has no play page', (await get('/play/mindustry')).status === 404);
const dlLog = await post('/api/downloads', { slug: 'mindustry' });
if (AUTHED) ok('download log recorded signed in', [200, 400].includes(dlLog.status));
else ok('downloads require sign-in', dlLog.status === 401);
const fav = await post('/api/favorites', { gameId: 1 });
if (!AUTHED) ok('favorites require sign-in', fav.status === 401);
const prof = await get('/profile');
if (AUTHED) ok('profile sidebar account screen', prof.status === 200 && prof.text.includes('data-testid="profile-side"'));
else ok('profile redirects anon to login', prof.status === 307);
for (const slug of ['shadow-dash', 'jewel-quest', 'nitro-street']) {
  const pl = await get(`/play/${slug}`);
  if (AUTHED) ok(`${slug} play serves engine`, pl.status === 200 && pl.text.includes(`data-engine="${slug}"`));
  else ok(`${slug} play gated for anon`, pl.status === 200 && pl.text.includes('data-testid="play-gate"') && !pl.text.includes(`data-engine="${slug}"`));
}

console.log(`\n${pass} passed, ${fail} failed (${AUTHED ? 'authed' : 'anon'})`);
process.exit(fail ? 1 : 0);
