import { NextResponse } from 'next/server';
import { getDevAsset } from '@/lib/devstats';

/* Public binary delivery of validated developer assets (immutable, CDN-cacheable). */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const asset = await getDevAsset(Number(id));
  if (!asset) return NextResponse.json({ error: 'not-found' }, { status: 404 });
  return new NextResponse(new Uint8Array(asset.data), {
    headers: {
      'Content-Type': asset.mime,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff'
    }
  });
}
