import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { currentUser } from '@/lib/auth';
import { limits } from '@/lib/rate-limit';
import { claimReward } from '@/lib/rewards';

export async function POST() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth' }, { status: 401 });
  const ip = ((await headers()).get('x-forwarded-for') ?? '').split(',')[0].trim() || 'local';
  if (!(await limits.claim(ip))) return NextResponse.json({ error: 'rate' }, { status: 429 });
  const res = await claimReward(user.id);
  if (!res.ok) return NextResponse.json({ error: 'already-claimed' }, { status: 409 });
  return NextResponse.json(res);
}
