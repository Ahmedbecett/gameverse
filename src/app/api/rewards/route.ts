import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { rewardStatus } from '@/lib/rewards';

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth' }, { status: 401 });
  return NextResponse.json(await rewardStatus(user.id));
}
