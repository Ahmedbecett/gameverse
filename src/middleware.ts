import { NextResponse } from 'next/server';
import { isLang } from '@/lib/i18n';
import type { NextRequest } from 'next/server';

/* Server-side gate: anonymous visitors get a clean 307 to the sign-in gate.
   Admin pages still re-verify the session AND the admin role server-side.
   R101-A2: ?lang=xx sets the locale cookie so hreflang URLs render that locale. */
export function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  /* R119: hand the pathname to server components (root layout gates the Adsterra
     tag per-route) via a request header — the documented middleware pattern. */
  const fwd = new Headers(req.headers);
  fwd.set('x-gv-path', path);
  
  if (path === '/admin' || path.startsWith('/admin/')) {
    if (!req.cookies.has('gv_session')) {
      return NextResponse.redirect(new URL('/admin', req.url), 307);
    }
    return NextResponse.next({ request: { headers: fwd } });
  }
  /* Developer dashboard: signed-in users only (the public landing page /developers stays open). */
  if (path === '/dev' || path.startsWith('/dev/')) {
    if (!req.cookies.has('gv_session')) {
      return NextResponse.redirect(new URL('/login?next=/dev', req.url), 307);
    }
    return NextResponse.next({ request: { headers: fwd } });
  }
  const lang = req.nextUrl.searchParams.get('lang');
  if (isLang(lang)) {
    const res = NextResponse.next({ request: { headers: fwd } });
    res.cookies.set('gv_lang', lang, { path: '/', maxAge: 365 * 86400, sameSite: 'lax' });
    return res;
  }
  return NextResponse.next({ request: { headers: fwd } });
}

export const config = {
  matcher: ['/admin', '/admin/:path*', '/((?!_next/static|_next/image|favicon.ico|covers|ads.txt|.*\\.(?:png|jpe?g|svg|webp|ico|txt|xml|js|css|map|woff2?)).*)']
};
