import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { notificationsFor, markNotificationsRead } from '@/lib/community';

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });
  return NextResponse.json({ notifications: await notificationsFor(user) });
}

export async function POST() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });
  await markNotificationsRead(user);
  return NextResponse.json({ ok: true });
}
