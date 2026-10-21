/* Functional production tests — run: node tests/run.mjs https://<deployment> */
const BASE = (process.argv[2] || process.env.TEST_URL || '').replace(/\/$/, '');
if (!BASE) { console.error('usage: node tests/run.mjs <base-url>'); process.exit(1); }
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name, extra); } };

async function get(path, headers = {}) {
  const r = await fetch(BASE + path, { redirect: 'manual', headers });
  const text = await r.text();
  return { status: r.status, text, headers: r.headers };
}
async function post(path, body, headers = {}) {
  const r = await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const text = await r.text();
  return { status: r.status, text };
}

const home = await get('/');
ok('home 200', home.status === 200);
ok('home brand', home.text.includes('GameVerse'));
ok('home shows seeded game', home.text.includes('Mindustry'));
ok('home real stats line', home.text.includes('data-testid="real-stats"'));
ok('home mockup panels', home.text.includes('data-testid="home-panels"'));
ok('home community banner', home.text.includes('data-testid="community-banner"'));

const games = await get('/games');
ok('library 200', games.status === 200);
const search = await get('/games?q=mindustry');
ok('search finds Mindustry', search.status === 200 && search.text.includes('Mindustry'));
const empty = await get('/games?q=zzzqqxx');
ok('empty search state', empty.status === 200 && empty.text.includes('data-testid="empty-results"'));
const covers1 = await get('/covers/memory-grid.png');
ok('original cover art served', covers1.status === 200 && covers1.headers.get('content-type')?.includes('image/'));
const covers2 = await get('/covers/mindustry.jpg');
ok('oss cover art served', covers2.status === 200 && covers2.headers.get('content-type')?.includes('image/'));
ok('game cards carry real art', home.text.includes('/covers/memory-grid.png') && home.text.includes('/covers/mindustry.jpg'));
const sidebar = await get('/games?type=play');
ok('library sidebar layout', sidebar.status === 200 && sidebar.text.includes('data-testid="games-sidebar"'));
ok('library live/download split', sidebar.text.includes('Live Play Games') || sidebar.text.includes('ألعاب مباشرة'));
const racing = await get('/games?category=racing');
ok('category filter racing', racing.status === 200 && racing.text.includes('SuperTuxKart') && racing.text.includes('Neon Lane'));

const gp = await get('/games/mindustry');
ok('game page 200', gp.status === 200);
ok('game page JSON-LD VideoGame', gp.text.includes('application/ld+json') && gp.text.includes('VideoGame'));
ok('game page license real', gp.text.includes('GPL-3.0'));
ok('game page canonical', gp.text.includes('rel="canonical"'));

const play = await get('/play/memory-grid');
ok('play page 200', play.status === 200);
ok('play page gated for anon (sign-in + robot check)', play.text.includes('data-testid="play-gate"'));
ok('gate has no game canvas for anon', !play.text.includes('data-engine="memory-grid"'));
const playDl = await get('/play/mindustry');
ok('download-only game has no play page', playDl.status === 404);

const dl = await get('/downloads');
ok('downloads 200', dl.status === 200);
ok('downloads real version', dl.text.includes('v160.7'));
ok('downloads link status badge', dl.text.includes('Link verified'));

const gta = await get('/games/gta-san-andreas');
ok('gta official-store page', gta.status === 200 && gta.text.includes('Commercial — official store only'));
const action = await get('/games?category=action');
ok('action category filter', action.status === 200 && action.text.includes('GTA'));
const sandbox = await get('/games?category=sandbox');
ok('sandbox category filter', sandbox.status === 200 && sandbox.text.includes('Minecraft') && sandbox.text.includes('Luanti'));
ok('new oss games in downloads', dl.text.includes('Warzone 2100') && dl.text.includes('OpenRA'));
ok('direct artifact buttons present', dl.text.includes('Windows 64 (zip)') && dl.text.includes('Windows 64 installer (exe)'));
ok('phone sign-in requires captcha', (await post('/api/auth/phone', { step: 'request', phone: '+213784302071' })).status === 400);
ok('phone sign-in validates number', (await post('/api/auth/phone', { step: 'request', phone: 'abc', captchaId: 'x', captchaAnswer: 'y' })).status === 400);
ok('email otp requires captcha', (await post('/api/auth/email', { step: 'request', email: 'player@example.com' })).status === 400);
ok('email otp validates address', (await post('/api/auth/email', { step: 'request', email: 'not-an-email', captchaId: '00000000-0000-4000-8000-000000000000', captchaAnswer: 'ABCD' })).status === 400);
ok('email otp wrong code 401', (await post('/api/auth/email', { step: 'verify', email: 'player@example.com', code: '000000' })).status === 401);
const origPage = await get('/original-games');
ok('originals 200 + 4 titles', origPage.status === 200 && ['Memory Grid', 'NumFuse', 'Pixel Trail', 'Neon Lane'].every((t) => origPage.text.includes(t)));

const prof = await get('/profile');
ok('profile anon shows sign-in only', prof.status === 200 && prof.text.includes('Continue with Google'));

const adminRoot = await get('/admin');
ok('admin root shows gate', adminRoot.status === 200 && adminRoot.text.includes('Studio sign-in'));
const adminSub = await get('/admin/games');
ok('admin subpage 307 for anon', adminSub.status === 307);

const apiGames = await get('/api/games');
const ag = JSON.parse(apiGames.text);
ok('api games list', apiGames.status === 200 && Array.isArray(ag.games) && ag.games.length >= 8);
ok('api games only published', ag.games.every((g) => g.status === 'published'));
const apiOne = await get('/api/games/mindustry');
ok('api game by slug', apiOne.status === 200 && JSON.parse(apiOne.text).game.title === 'Mindustry');
const api404 = await get('/api/games/does-not-exist');
ok('api unknown slug 404', api404.status === 404);
const apiCats = await get('/api/categories');
ok('api categories', apiCats.status === 200 && JSON.parse(apiCats.text).categories.length >= 4);

ok('reviews require auth', (await post('/api/reviews', { gameId: 1, rating: 5 })).status === 401);
ok('favorites require auth', (await post('/api/favorites', { gameId: 1 })).status === 401);
ok('reports require auth', (await post('/api/reports', { gameId: 1, reason: 'test report reason' })).status === 401);
ok('play-sessions invalid 400', (await post('/api/play-sessions', { slug: 'memory-grid', score: -5 })).status === 400);
const sess = await post('/api/play-sessions', { slug: 'memory-grid', score: 120, durationSec: 42 });
ok('play-sessions records real session', sess.status === 200);
const after = await get('/api/games/memory-grid');
ok('play count reflects session', Number(JSON.parse(after.text).game.play_count) >= 1);
ok('admin write requires auth', (await post('/api/admin/games', { title: 'x' })).status === 403);
ok('admin stats requires auth', (await get('/api/admin/stats')).status === 403);
ok('session without captcha rejected 400', (await post('/api/auth/session', { idToken: 'not-a-token' })).status === 400);
const cap = await get('/api/captcha');
const capJ = JSON.parse(cap.text);
ok('captcha endpoint serves svg challenge', cap.status === 200 && capJ.id && capJ.svg.includes('<svg'));
ok('wrong captcha answer rejected', (await post('/api/auth/session', { idToken: 'x'.repeat(20), captchaId: capJ.id, captchaAnswer: 'WRONG' })).status === 400);
ok('admin otp without captcha rejected', (await post('/api/admin/auth', { step: 'request', email: 'ahmedbecetti41@gmail.com' })).status === 400);
ok('downloads require sign-in', (await post('/api/downloads', { slug: 'mindustry' })).status === 401);
const login = await get('/login');
ok('login page 200', login.status === 200 && login.text.includes('Sign in'));

const ads = await get('/ads.txt');
ok('ads.txt live with publisher', ads.status === 200 && ads.text.includes('pub-6858364141205978'));
const robots = await get('/robots.txt');
ok('robots blocks admin', robots.status === 200 && robots.text.includes('/admin'));
const sitemap = await get('/sitemap.xml');
ok('sitemap includes game pages', sitemap.status === 200 && sitemap.text.includes('/games/mindustry'));

const ar = await get('/', { Cookie: 'gv_lang=ar' });
ok('arabic rtl', ar.text.includes('dir="rtl"') && ar.text.includes('lang="ar"'));
const fr = await get('/', { Cookie: 'gv_lang=fr' });
ok('french locale', fr.text.includes('lang="fr"'));
const light = await get('/', { Cookie: 'gv_theme=light' });
ok('light theme', light.text.includes('data-theme="light"'));

const cats = await get('/categories');
ok('categories neon tiles', cats.status === 200 && cats.text.includes('data-testid="category-tiles"'));
const sr = await get('/search?q=mindustry');
ok('search results rows', sr.status === 200 && sr.text.includes('data-testid="results-count"') && sr.text.includes('Mindustry'));
const srEmpty = await get('/search?q=zzzqqxx');
ok('search empty state', srEmpty.status === 200 && srEmpty.text.includes('data-testid="empty-results"'));
const sup = await get('/support');
ok('support help center + form', sup.status === 200 && sup.text.includes('data-testid="support-form"') && sup.text.includes('FAQ'));
const supBad = await post('/api/support', { name: 'A', email: 'not-an-email', message: 'short' });
ok('support validates input', supBad.status === 400);
const news = await get('/news');
ok('news feed carries real studio events', news.status === 200 && news.text.includes('data-testid="news-list"') && news.text.includes('Partnership applications submitted'));
const cr = await get('/copyright');
ok('copyright policy page', cr.status === 200 && cr.text.includes('Third-party games'));
const origBanner = await get('/original-games');
ok('originals featured banner', origBanner.status === 200 && origBanner.text.includes('data-testid="originals-featured"'));
ok('home hero carousel (mockup)', home.text.includes('data-testid="hero-carousel"'));
ok('home three library rows', home.text.includes('(Play Online)') && home.text.includes('(Download)') && home.text.includes('(Original Games)'));
ok('footer four columns', home.text.includes('Quick links') && home.text.includes('Legal'));
ok('downloads grid layout', dl.text.includes('data-testid="downloads-grid"'));
ok('game page mockup tabs', gp.text.includes('data-testid="game-tabs"'));
ok('play page info + controls panels', play.text.includes('Game info') && play.text.includes('Controls'));
ok('sitemap covers new pages', sitemap.status === 200 && sitemap.text.includes('/categories') && sitemap.text.includes('/support'));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
