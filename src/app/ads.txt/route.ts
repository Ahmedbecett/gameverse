import { NextResponse } from 'next/server';

/*
 * Serves /ads.txt only when the owner has actually configured advertising.
 *  - ADS_TXT            : full file, multi-line (wins if present)
 *  - ADSENSE_ADS_TXT    : single AdSense line, kept for backward compatibility
 * Before that, a 404 is the honest response (no fake publisher declarations).
 */
export async function GET() {
  const body = (process.env.ADS_TXT ?? process.env.ADSENSE_ADS_TXT ?? '').trim();
  const enabled = process.env.ADS_ENABLED === '1' && body.length > 0;
  if (!enabled) {
    return new NextResponse('Not found', { status: 404 });
  }
  return new NextResponse(`${body}\n`, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600'
    }
  });
}
