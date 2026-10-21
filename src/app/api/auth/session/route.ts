import { NextRequest, NextResponse } from 'next/server';
import { sessionSchema } from '@/lib/validation';
import { upsertUser, createSession, destroySession } from '@/lib/auth';
import { consumeCaptcha } from '@/lib/captcha';
import { limits } from '@/lib/rate-limit';

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') ?? 'local';
  if (!(await limits.otpVerify(`signin:${ip}`))) return NextResponse.json({ error: 'Too many attempts.' }, { status: 429 });
  const body = await req.json().catch(() => ({}));
  const parsed = sessionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
  /* Anti-bot gate: a solved, single-use server captcha is mandatory before any session is created. */
  if (!(await consumeCaptcha(String(body.captchaId ?? ''), String(body.captchaAnswer ?? '')))) {
    return NextResponse.json({ error: 'Robot check failed — solve the code and try again.' }, { status: 400 });
  }
  try {
    const decoded = await (await import('@/lib/firebase-server')).firebaseAdmin().verifyIdToken(parsed.data.idToken);
    const email = String(decoded.email ?? '').toLowerCase();
    if (!email) return NextResponse.json({ error: 'Google account has no email.' }, { status: 401 });
    const user = await upsertUser(email, String(body.name ?? '') || decoded.name, String(body.photo ?? '') || decoded.picture);
    await createSession(user);
    return NextResponse.json({ ok: true, user: { id: user.id, role: user.role } });
  } catch {
    return NextResponse.json({ error: 'Google token verification failed.' }, { status: 401 });
  }
}

export async function DELETE() {
  await destroySession();
  return NextResponse.json({ ok: true });
}
