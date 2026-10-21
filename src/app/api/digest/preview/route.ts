import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { sendDigestTo } from '@/lib/digest';
import { limits } from '@/lib/rate-limit';

/* Self-service preview: send MY digest to ME right now (real Brevo send, logged).
   Rate-limited 1/hour per user so it cannot be abused as a mail bomb. */
export async function POST() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  if (!(await limits.digestPreview(user.id))) return NextResponse.json({ error: 'Slow down.' }, { status: 429 });
  const status = await sendDigestTo(user.id);
  return NextResponse.json({ ok: true, delivered: status === 'accepted', status });
}
