import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/* Server-side gate: anonymous visitors get a clean 307 to the sign-in gate.
   Admin pages still re-verify the session AND the admin role server-side. */
export function middleware(req: NextRequest) {
  if (!req.cookies.has('gv_session')) {
    return NextResponse.redirect(new URL('/admin', req.url), 307);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/admin/:path+'] };
