import type { NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';

const EEA = new Set(['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO', 'GB', 'CH']);

const HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store, max-age=0',
  'Content-Security-Policy': "frame-ancestors 'self'",
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'X-Robots-Tag': 'noindex, nofollow'
};

const BLANK = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>Sponsored banner unavailable</title></head><body></body></html>';

/*
 * R130 — isolated host document for the owner-supplied 300×600 Data527 /
 * Advertica tag. The audited responsive.js can write winning OpenRTB markup
 * and execute creative scripts in its host document, so it is deliberately
 * never loaded in a normal GameVerse page. The parent embeds this route in a
 * sandbox without allow-same-origin: the tag gets its own opaque origin and
 * cannot read GameVerse DOM, local storage, cookies or account state.
 */
const BANNER = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Sponsored banner</title>
<style>
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: transparent; }
  body { display: flex; align-items: flex-start; justify-content: center; }
  ins { display: block; max-width: 100%; margin: 0 auto; }
  body > iframe, body > div { display: block; width: 100% !important; height: 100% !important; max-width: 300px; max-height: 600px; margin: 0 auto; border: 0; }
</style>
</head>
<body>
<ins style="width:300px;height:600px" data-width="300" data-height="600" class="p5633dc1d78" data-domain="https://data527.click" data-affquery="/cfe5bccc021954f2351c/5633dc1d78/?placementName=gameverse"><script src="https://data527.click/js/responsive.js" async></script></ins>
</body>
</html>`;

export function GET(req: NextRequest) {
  const country = (req.headers.get('x-vercel-ip-country') ?? '').toUpperCase();
  const cookie = req.headers.get('cookie') ?? '';
  const saved = /(?:^|;\s*)gv_consent=(granted|denied)(?:;|$)/.exec(cookie)?.[1];
  const granted = saved === 'granted' || (!EEA.has(country) && saved !== 'denied');
  const nativeShell = /GameVerseApp\//i.test(req.headers.get('user-agent') ?? '');

  return new Response(granted && !nativeShell ? BANNER : BLANK, { headers: HEADERS });
}
