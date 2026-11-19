import { NextResponse } from 'next/server';
import { isLang } from '@/lib/i18n';
import { pagePartnersFor } from '@/lib/adPartners';
import type { NextRequest } from 'next/server';

/*
 * R137 — the middleware is the SINGLE source of the Content-Security-Policy
 * (it was removed from vercel.json: two sources emit two conflicting headers).
 *
 * Every page gets the strict allow-list policy. The policy relaxes to
 * `script-src 'self' 'unsafe-inline' https:` ONLY on routes that a
 * page-placement partner (Monetag push/vignette/popunder) declares, because
 * those networks rotate domains constantly (quge5 → auqot → b3mny → ekhay → …)
 * and a static allow-list breaks within weeks. Everything sensitive stays
 * strict regardless: /privacy /play/* /login /profile /admin /dev /api and
 * /partner-frame never relax.
 *
 * Server-side gate: anonymous visitors get a clean 307 to the sign-in gate on
 * /admin and /dev. Admin pages still re-verify the session AND the admin role
 * server-side. R101-A2: ?lang=xx sets the locale cookie and is forwarded as
 * x-gv-lang so metadata (self-referencing canonical + hreflang) matches the
 * rendered locale on the FIRST request, before the browser returns the cookie.
 */

const STRICT_CSP =
  "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self'; script-src 'self' 'unsafe-inline' https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.googleadservices.com https://*.doubleclick.net https://*.google.com https://*.adtrafficquality.google https://www.gstatic.com https://fundingchoicesmessages.google.com https://cdn.axiomads.io https://www.perchads.com https://cdn.apitiny.net https://va.vercel-scripts.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data: https:; connect-src 'self' https:; frame-src 'self' https:; worker-src 'self' blob:; manifest-src 'self'; media-src 'self' https:; upgrade-insecure-requests";

const RELAXED_CSP =
  "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self'; script-src 'self' 'unsafe-inline' https:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data: https:; connect-src 'self' https:; frame-src 'self' https:; worker-src 'self' blob:; manifest-src 'self'; media-src 'self' https:; upgrade-insecure-requests";

/* The old Vercel origin stays reachable only as a permanent redirect. This
   keeps every path/query intact and avoids duplicate content while the custom
   domain is the canonical origin for links, sitemap, canonical tags and APIs. */
const CANONICAL_HOST = 'gamevers.is-pro.dev';
const LEGACY_HOSTS = new Set(['gameverse-henna.vercel.app']);

export function middleware(req: NextRequest) {
  const host = (req.headers.get('host') ?? '').split(':')[0].toLowerCase();
  if (LEGACY_HOSTS.has(host)) {
    const target = new URL(req.url);
    target.protocol = 'https:';
    target.host = CANONICAL_HOST;
    return NextResponse.redirect(target, 308);
  }

  const path = req.nextUrl.pathname;
  /* R124: hand the pathname to server components (root layout gates the Axiom
     banner per-route) via a request header — the documented middleware pattern. */
  const fwd = new Headers(req.headers);
  fwd.set('x-gv-path', path);
  /* Never trust a client-supplied locale header: resolve it from ?lang first,
     then from the signed-in browser cookie, then fall back to English. */
  const requestedLang = req.nextUrl.searchParams.get('lang');
  const cookieLang = req.cookies.get('gv_lang')?.value;
  fwd.set('x-gv-lang', isLang(requestedLang) ? requestedLang : isLang(cookieLang) ? cookieLang : 'en');

  /* R137: relaxed CSP only where a page-placement partner owns this route. */
  const csp = pagePartnersFor(path).length > 0 ? RELAXED_CSP : STRICT_CSP;
  const withCsp = (res: NextResponse): NextResponse => {
    res.headers.set('Content-Security-Policy', csp);
    return res;
  };

  if (path === '/admin' || path.startsWith('/admin/')) {
    if (!req.cookies.has('gv_session')) {
      return NextResponse.redirect(new URL('/admin', req.url), 307);
    }
    return withCsp(NextResponse.next({ request: { headers: fwd } }));
  }
  /* Developer dashboard: signed-in users only (the public landing page /developers stays open). */
  if (path === '/dev' || path.startsWith('/dev/')) {
    if (!req.cookies.has('gv_session')) {
      return NextResponse.redirect(new URL('/login?next=/dev', req.url), 307);
    }
    return withCsp(NextResponse.next({ request: { headers: fwd } }));
  }
  const lang = req.nextUrl.searchParams.get('lang');
  if (isLang(lang)) {
    const res = withCsp(NextResponse.next({ request: { headers: fwd } }));
    res.cookies.set('gv_lang', lang, { path: '/', maxAge: 365 * 86400, sameSite: 'lax' });
    return res;
  }
  return withCsp(NextResponse.next({ request: { headers: fwd } }));
}

export const config = {
  /* R137: partner-frame is excluded — the frame document must stay free to
     load the network tag inside its sandbox (no CSP header at all). */
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|covers|ads.txt|partner-frame|.*\\.(?:png|jpe?g|svg|webp|ico|txt|xml|js|css|map|woff2?)).*)'
  ]
};
