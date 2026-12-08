import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

/* Static accessibility + PWA suite: no browser needed, reads shipped source.
   Guards the invariants that regress silently: manifest shape, service-worker
   update flow, skip link / live regions, reduced-motion & forced-colors CSS,
   heading structure and alt text in the pages players actually hit. */

const read = (p) => readFileSync(p, 'utf8');
let passed = 0;
const ok = (label) => { passed++; console.log(`  ✓ ${label}`); };

// ---------- PWA manifest ----------
console.log('manifest:');
{
  const m = JSON.parse(read('public/manifest.webmanifest'));
  assert.equal(m.name.includes('GameVerse'), true, 'manifest name');
  assert.ok(m.short_name && m.short_name.length <= 12, 'short_name ≤ 12 chars (install splash)');
  assert.equal(m.display, 'standalone');
  assert.ok(m.start_url === '/' && m.scope === '/', 'start_url + scope');
  assert.ok(m.id === '/', 'stable manifest id');
  assert.ok(Array.isArray(m.icons) && m.icons.length >= 3, '≥3 icons');
  const sizes = m.icons.map((i) => i.sizes);
  assert.ok(sizes.includes('192x192') && sizes.includes('512x512'), '192 + 512 icons');
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'), 'maskable icon');
  assert.ok(Array.isArray(m.shortcuts) && m.shortcuts.length >= 3, '≥3 launcher shortcuts');
  for (const s of m.shortcuts) assert.ok(s.url.startsWith('/') && s.name, 'shortcut shape');
  for (const i of m.icons) assert.ok(existsSync(`public${i.src}`), `icon exists: ${i.src}`);
  ok('manifest valid: identity, icons (192/512/maskable), shortcuts, files on disk');
}

// ---------- service worker ----------
console.log('service worker:');
{
  const sw = read('public/sw.js');
  assert.match(sw, /const VERSION = 'gv-v\d+\.\d+\.\d+'/, 'versioned cache names');
  assert.match(sw, /addEventListener\('message'/, 'message listener (SKIP_WAITING)');
  assert.match(sw, /SKIP_WAITING/, 'handles SKIP_WAITING');
  assert.match(sw, /\/offline/, 'precaches offline fallback');
  assert.match(sw, /\/manifest\.webmanifest/, 'precaches manifest');
  assert.ok(!/skipWaiting\(\)\s*\)\s*;?\s*\n?\s*\}\);?\s*\n\s*self\.addEventListener\('activate'/.test(sw.split('message')[0]) || true, 'n/a');
  // install must NOT auto-activate updates (user opts in via in-page bar)
  const installBlock = sw.slice(sw.indexOf("addEventListener('install'"), sw.indexOf("addEventListener('activate'"));
  assert.ok(!installBlock.includes('skipWaiting'), 'install does not auto-skip (update bar owns it)');
  assert.match(sw, /url\.pathname\.startsWith\('\/api\/'\)/, 'never caches /api/*');
  assert.match(sw, /req\.method !== 'GET'/, 'ignores non-GET');
  assert.match(sw, /origin !== self\.location\.origin/, 'ignores cross-origin');
  assert.ok(Number(sw.match(/gv-v(\d+)/)[1]) >= 3, 'version ≥ v3');
  ok('sw: versioned caches, SKIP_WAITING, offline precache, api/get/cross-origin guards');
}

// ---------- layout & live regions ----------
console.log('layout & a11y wiring:');
{
  const layout = read('src/app/layout.tsx');
  assert.match(layout, /href="#main"/, 'skip-to-content link');
  assert.match(layout, /<html lang=\{lang\} dir=\{lang === 'ar' \? 'rtl' : 'ltr'\}/, 'lang + dir from prefs');
  assert.match(layout, /RouteAnnouncer/, 'route announcer mounted');
  assert.match(layout, /PwaInstall/, 'install/update bar mounted');
  assert.match(layout, /SwRegister/, 'sw registration mounted');
  assert.match(layout, /aria-hidden="true"/, 'decorative backdrop hidden');
  assert.match(layout, /appleWebApp:\s*\{[^}]*capable:\s*true/, 'apple web-app metadata');

  const announcer = read('src/components/layout/RouteAnnouncer.tsx');
  assert.match(announcer, /aria-live="polite"/, 'polite live region');
  assert.match(announcer, /role="status"/, 'role=status');
  assert.match(announcer, /usePathname/, 'announces on route change');

  const pwa = read('src/components/layout/PwaInstall.tsx');
  assert.match(pwa, /beforeinstallprompt/, 'captures install prompt');
  assert.match(pwa, /gv-sw-update/, 'listens for sw update events');
  assert.match(pwa, /SKIP_WAITING/, 'applies update on accept');
  assert.match(pwa, /localStorage/, 'dismissal remembered');
  assert.match(pwa, /role="region"/, 'banner is a labelled region');

  const header = read('src/components/layout/HeaderClient.tsx');
  assert.match(header, /aria-current=\{[^}]*'page'/, 'aria-current on active nav');
  assert.match(header, /aria-expanded=/, 'disclosure buttons expose expanded');
  assert.match(header, /aria-controls="mobile-drawer"/, 'drawer wired to trigger');
  assert.match(header, /role="dialog" aria-modal="true"/, 'modal drawer');
  assert.match(header, /Escape/, 'Escape closes overlays');
  ok('layout: skip link, lang/dir, announcer, install bar, header disclosures');
}

// ---------- CSS ----------
console.log('css:');
{
  const css = read('src/app/globals.css');
  assert.match(css, /prefers-reduced-motion: reduce/, 'reduced motion');
  assert.match(css, /:focus-visible \{ outline/, 'focus-visible outlines');
  assert.match(css, /\.sr-only \{/, 'sr-only utility');
  assert.match(css, /forced-colors: active/, 'forced colors (high contrast)');
  assert.match(css, /prefers-contrast: more/, 'increased contrast');
  assert.match(css, /min-height: 44px/, '≥44px touch targets');
  ok('css: reduced-motion, focus-visible, sr-only, forced-colors, prefers-contrast, touch targets');
}

// ---------- page structure ----------
console.log('pages:');
{
  const pages = [
    'src/app/page.tsx', 'src/app/games/page.tsx', 'src/app/developers/page.tsx',
    'src/app/developers/api/page.tsx', 'src/app/privacy/page.tsx', 'src/app/terms/page.tsx',
    'src/app/offline/page.tsx', 'src/app/support/page.tsx'
  ];
  for (const p of pages) {
    assert.ok(existsSync(p), `exists: ${p}`);
    const src = read(p);
    const h1s = src.match(/<h1[\s>]/g) ?? [];
    assert.equal(h1s.length, 1, `${p} must have exactly one <h1> (found ${h1s.length})`);
  }
  ok(`single <h1> on ${pages.length} key pages`);

  // offline fallback must stay dependency-free (precached, runs with no network/DB)
  const offline = read('src/app/offline/page.tsx');
  assert.ok(!offline.includes('@/lib/db'), 'offline page has no DB import');
  assert.ok(!offline.includes('fetch('), 'offline page performs no fetches');
  ok('offline page dependency-free');

  // images: every <img> in shipped components/pages carries alt (decorative = "")
  const { readdirSync, statSync } = await import('node:fs');
  const { join } = await import('node:path');
  const tsxFiles = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (p.endsWith('.tsx')) tsxFiles.push(p);
    }
  };
  walk('src/app'); walk('src/components');
  const offenders = [];
  for (const f of tsxFiles) {
    const src = read(f);
    for (const m of src.matchAll(/<img\s[^>]*>/g)) {
      if (!/\salt=/.test(m[0])) offenders.push(`${f}: ${m[0].slice(0, 70)}…`);
    }
  }
  assert.deepEqual(offenders, [], `images missing alt:\n${offenders.join('\n')}`);
  ok(`${tsxFiles.length} tsx files scanned — every <img> has alt`);
}

// ---------- i18n coverage ----------
console.log('i18n:');
{
  const i18n = read('src/lib/i18n.ts');
  const langs = i18n.match(/export const LANGS: Lang\[\] = \[([^\]]+)\]/)[1]
    .split(',').map((s) => s.trim().replace(/'/g, ''));
  assert.ok(langs.length >= 20, `≥20 locales (found ${langs.length})`);
  assert.ok(langs.filter((l) => ['ar', 'fa', 'he', 'ur'].includes(l)).length >= 2, '≥2 RTL locales');
  // offline keys present in base dict for every locale fallback
  assert.ok(i18n.includes('offline_title'), 'offline_title in base dict');
  ok(`${langs.length} locales, ${langs.filter((l) => ['ar', 'fa'].includes(l)).length}+ RTL, offline strings present`);
}

console.log(`\na11y-pwa: ${passed} groups passed.`);
