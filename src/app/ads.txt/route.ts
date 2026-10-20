import { NextResponse } from 'next/server';

/* Serves ads.txt only once advertising is approved and configured.
   Before that, a 404 is the honest response (no fake publisher declarations). */
export async function GET() {
  if (process.env.ADS_ENABLED !== '1' || !process.env.ADSENSE_ADS_TXT) {
    return new NextResponse('Not found', { status: 404 });
  }
  return new NextResponse(process.env.ADSENSE_ADS_TXT + '\n', {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }
  });
}
