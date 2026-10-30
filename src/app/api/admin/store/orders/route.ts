import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { q } from '@/lib/db';

export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'admin-required' }, { status: 403 });
  const orders = await q(
    `SELECT o.id, o.status, o.total_cents, o.currency, o.created_at, o.paid_at, o.fulfilled_at, u.email, u.username
       FROM gameverse.orders o JOIN gameverse.users u ON u.id = o.user_id
      ORDER BY o.created_at DESC LIMIT 200`);
  return NextResponse.json({ orders });
}
