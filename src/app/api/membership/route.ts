import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { listPlans, membershipFor } from '@/lib/membership';

/* Plans are public; the effective membership requires a session. */
export async function GET() {
  const plans = await listPlans();
  const user = await currentUser();
  const membership = user ? await membershipFor(user) : { tier: 'free' as const, source: 'free', since: new Date(0).toISOString(), expires_at: null };
  return NextResponse.json({ plans, membership });
}
