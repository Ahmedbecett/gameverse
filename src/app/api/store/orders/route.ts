import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { ordersFor } from '@/lib/store';

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });
  return NextResponse.json({ orders: await ordersFor(user) });
}
