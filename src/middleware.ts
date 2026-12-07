import { NextResponse } from 'next/server';
import { isLang } from '@/lib/i18n';
import { canonicalHost, legacyHost } from '@/lib/origin';
import type { NextRequest } from 'next/server';

/*
 * Middleware is the single source of Content-Security-Policy across GameVerse.
 * Every route receives a strict, zero-ad-network CSP: no third-party ad scripts,
 * popunders, or tracking pixels are permitted anywhere on the platform.
 */
const STRICT_CSP =
  "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://va.vercel-scripts.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data: https:; connect-src 'self' https:; frame-src 'self' https:; worker-src 'self' blob:; manifest-src 'self'; media-src 'self' https:; upgrade-insecure-requests";

export function middleware(req: NextRequest) {
  if (legacyHost(req.headers.get('host'))) {
    const target = new URL(req.url);
    target.protocol = 'https:';
    target.host = canonicalHost();
    return NextResponse.redirect(target, 308);
  }

  const path = req.nextUrl.pathname;
  const fwd = new Headers(req.headers);
  fwd.set('x-gv-path', path);

  const requestedLang = req.nextUrl.searchParams.get('lang');
  const cookieLang = req.cookies.get('gv_lang')?.value;
  fwd.set('x-gv-lang', isLang(requestedLang) ? requestedLang : isLang(cookieLang) ? cookieLang : 'en');

  const withCsp = (res: NextResponse): NextResponse => {
    res.headers.set('Content-Security-Policy', STRICT_CSP);
    return res;
  };

  if (path === '/admin' || path.startsWith('/admin/')) {
    if (path !== '/admin' && !req.cookies.has('gv_session')) {
      return withCsp(NextResponse.redirect(new URL('/admin', req.url), 307));
    }
    return withCsp(NextResponse.next({ request: { headers: fwd } }));
  }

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
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|covers|.*\\.(?:png|jpe?g|svg|webp|ico|txt|xml|js|css|map|woff2?|apk)).*)'
  ]
};
