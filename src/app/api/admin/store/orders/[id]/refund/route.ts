import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { refundOrder } from '@/lib/store';

/* Admin refund: real PayPal refund first, then local mirror + library revocation. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'admin-required' }, { status: 403 });
  const { id } = await ctx.params;
  let body: any = {};
  try { body = await req.json(); } catch { /* reason optional */ }
  try {
    const result = await refundOrder(id, String(body?.reason ?? 'admin-refund'));
    return NextResponse.json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'refund-failed';
    if (msg === 'order-not-found') return NextResponse.json({ error: msg }, { status: 404 });
    if (msg === 'not-refundable' || msg === 'no-capture') return NextResponse.json({ error: msg }, { status: 409 });
    console.error('admin refund', e);
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
