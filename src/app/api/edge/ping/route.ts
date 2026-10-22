export const runtime = 'edge';

/* R114 global-speed package: proves which edge region answered, from the browser. */
export async function GET() {
  return Response.json({ region: process.env.VERCEL_REGION ?? 'edge', pop: 'vercel-edge' }, { headers: { 'cache-control': 'no-store' } });
}
