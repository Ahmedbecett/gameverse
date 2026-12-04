// GameVerse regression matrix: routes × widths, overflow check, evidence shots.
// usage: node matrix.js [baseURL]  (default http://127.0.0.1:3111)
const path = require('path');
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://127.0.0.1:3111';
const OUT_DIR = process.env.SHOTS_DIR || path.join(process.cwd(), 'artifacts', 'shots');
const ROUTES = ['/', '/?lang=ar', '/?lang=fr', '/games', '/games?lang=ar', '/store', '/store?lang=ar', '/community', '/developers', '/membership', '/downloads', '/login'];
const WIDTHS = [360, 390, 768, 1024, 1440];
(async () => {
  const browser = await chromium.launch();
  let pass = 0, fail = 0;
  for (const r of ROUTES) {
    for (const w of WIDTHS) {
      const page = await browser.newPage({ viewport: { width: w, height: 800 } });
      try {
        const res = await page.goto(BASE + r, { waitUntil: 'domcontentloaded', timeout: 45000 });
        await page.waitForTimeout(500);
        const over = await page.evaluate(() => document.scrollingElement.scrollWidth - window.innerWidth);
        const ok = res.status() === 200 && over <= 1;
        ok ? pass++ : fail++;
        if (!ok) console.log(`FAIL ${r} @${w} status=${res.status()} overflow=${over}px`);
      } catch (e) { fail++; console.log(`FAIL ${r} @${w} ${e.message.slice(0, 80)}`); }
      await page.close();
    }
  }
  console.log(`MATRIX ${pass}/${pass + fail}`);
  // evidence shots
  const fs = require('fs');
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const shot = async (name, w, url, fn) => {
    const page = await browser.newPage({ viewport: { width: w, height: 800 }, deviceScaleFactor: 2 });
    await page.goto(BASE + url, { waitUntil: 'networkidle', timeout: 45000 });
    await page.waitForTimeout(700);
    if (fn) await fn(page);
    await page.screenshot({ path: path.join(OUT_DIR, `${name}.png`), fullPage: false });
    await page.close();
    console.log('shot', name);
  };
  await shot('p2h-mobile-home', 390, '/');
  await shot('p2h-footer', 390, '/', async p => { await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(400); });
  await shot('p2h-detail-shots', 390, '/games/mindustry', async p => { await p.evaluate(() => { const el = [...document.querySelectorAll('h2,h3')].find(h => /screenshots|لقطات|Captures/i.test(h.textContent)); if (el) el.scrollIntoView({ block: 'start' }); }); await p.waitForTimeout(400); });
  await shot('p2h-desktop-home', 1440, '/');
  await browser.close();
})();
