import type { NextRequest } from 'next/server';
import { adMode, partnerById } from '@/lib/adPartners';
import { isAdFreeRoute } from '@/lib/ads';

export const dynamic = 'force-dynamic';

const EEA = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE',
  'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS',
  'LI', 'NO', 'GB', 'CH'
]);

const HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store, max-age=0',
  /* This document may only be framed by GameVerse itself. */
  'Content-Security-Policy': "frame-ancestors 'self'",
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff'
};

const BLANK = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>unavailable</title></head><body></body></html>';

/* The partner tag is written into its own isolated document, never into a
   GameVerse page. `?p=<partner name>` only selects from the server-side
   allow-list — arbitrary URLs can never be injected here. */
function documentFor(src: string, container: string, partner: string): string {
  const safeSrc = src.replace(/"/g, '&quot;');
  const safeContainer = container.replace(/[^A-Za-z0-9_-]/g, '');
  const safePartner = partner.replace(/[^A-Za-z0-9_-]/g, '');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>sponsored</title>
<style>
  html,body{margin:0;padding:0;background:transparent;overflow:hidden}
  body{display:flex;align-items:center;justify-content:center;min-height:100vh}
  #${safeContainer}{width:100%;max-width:728px;min-height:60px;margin:0 auto}
  #${safeContainer} iframe,#${safeContainer} img,#${safeContainer} ins{max-width:100%!important}
</style>
</head>
<body>
<div id="${safeContainer}"></div>
<script async data-cfasync="false" src="${safeSrc}"></script>
<script>
/* R135b — tell the parent whether the network actually painted something, so an
   empty creative never leaves a blank "Sponsored" box on the page. Best-effort
   only: this script is ours, and it never touches the network's own code. */
(function () {
  var host = document.getElementById('${safeContainer}');
  function painted() {
    if (!host) return false;
    if (host.childElementCount > 0) return true;
    if (host.textContent && host.textContent.trim().length > 0) return true;
    return host.offsetHeight >= 40;
  }
  var sent = false;
  function report(filled) {
    if (sent) return;
    sent = true;
    try { parent.postMessage({ type: 'gv-partner-state', partner: '${safePartner}', filled: filled }, '*'); } catch (e) {}
  }
  var started = Date.now();
  var timer = setInterval(function () {
    if (painted()) { clearInterval(timer); report(true); }
    else if (Date.now() - started > 8000) { clearInterval(timer); report(false); }
  }, 500);
})();
</script>
</body>
</html>`;
}

export function GET(req: NextRequest) {
  const country = (req.headers.get('x-vercel-ip-country') ?? '').toUpperCase();
  const cookie = req.headers.get('cookie') ?? '';
  const saved = /(?:^|;\s*)gv_consent=(granted|denied)(?:;|$)/.exec(cookie)?.[1];
  const granted = saved === 'granted' || (!EEA.has(country) && saved !== 'denied');
  const nativeShell = /GameVerseApp\//i.test(req.headers.get('user-agent') ?? '');
  const path = req.nextUrl.searchParams.get('path') ?? '/';

  const partner = partnerById(req.nextUrl.searchParams.get('p') ?? '');
  const modeOk = adMode === 'partner' || adMode === 'split' || adMode === 'mixed';
  const allowed = granted && !nativeShell && modeOk && Boolean(partner) && !isAdFreeRoute(path);

  return new Response(allowed && partner ? documentFor(partner.src, partner.container, partner.name) : BLANK, {
    headers: HEADERS
  });
}
