import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { getOrderWithItems, settleOrder } from '@/lib/store';

/* Called by /checkout/return after PayPal redirects back. Server re-verifies the
   payment against the PayPal API — the browser's word is never trusted. */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'bad-json' }, { status: 400 }); }
  const orderId = String(body?.orderId ?? '');
  const owned = await getOrderWithItems(orderId);
  if (!owned || owned.order.user_id !== user.id) return NextResponse.json({ error: 'not-found' }, { status: 404 });
  try {
    const result = await settleOrder(orderId);
    return NextResponse.json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'settle-failed';
    if (msg === 'amount-mismatch') return NextResponse.json({ error: msg }, { status: 409 });
    console.error('settle failed', e);
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
