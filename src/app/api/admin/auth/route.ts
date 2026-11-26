import { NextRequest, NextResponse } from 'next/server';
import { createOtp, consumeOtp, createSession, destroySession, isAdminEmail, safeNext, upsertUser } from '@/lib/auth';
import { consumeCaptcha } from '@/lib/captcha';
import { limits } from '@/lib/rate-limit';
import { sendMail, otpBody } from '@/lib/mail';
import { otpRequestSchema, otpVerifySchema } from '@/lib/validation';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const step = String(body.step ?? 'request');
  /* Every credential issuance path (email code, Google) must pass the robot check first. */
  const captchaOk = await consumeCaptcha(String(body.captchaId ?? ''), String(body.captchaAnswer ?? ''));

  if (step === 'request') {
    const parsed = otpRequestSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: 'Invalid email.' }, { status: 400 });
    const email = parsed.data.email.toLowerCase();
    if (!isAdminEmail(email)) return NextResponse.json({ ok: false, error: 'This area is restricted to the studio admin.' }, { status: 403 });
    if (!captchaOk) return NextResponse.json({ ok: false, error: 'Robot check failed — solve the code and try again.' }, { status: 400 });
    if (!(await limits.otp(email))) return NextResponse.json({ ok: false, error: 'Too many attempts. Try again later.' }, { status: 429 });
    const code = await createOtp(email);
    const sent = await sendMail(email, 'Your GameVerse admin verification code', otpBody(code));
    if (!sent) return NextResponse.json({ ok: false, error: 'Could not send the code right now.' }, { status: 502 });
    return NextResponse.json({ ok: true });
  }

  if (step === 'verify') {
    const parsed = otpVerifySchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: 'Invalid payload.' }, { status: 400 });
    const email = parsed.data.email.toLowerCase();
    if (!(await limits.otpVerify(email))) return NextResponse.json({ ok: false, error: 'Too many attempts.' }, { status: 429 });
    if (!isAdminEmail(email) || !(await consumeOtp(email, parsed.data.code))) {
      return NextResponse.json({ ok: false, error: 'Invalid or expired code.' }, { status: 401 });
    }
    const user = await upsertUser(email);
    await createSession(user);
    return NextResponse.json({ ok: true, next: safeNext(body.next) ?? '/admin' });
  }

  if (step === 'google') {
    if (!captchaOk) return NextResponse.json({ ok: false, error: 'Robot check failed — solve the code and try again.' }, { status: 400 });
    try {
      const decoded = await (await import('@/lib/firebase-server')).firebaseAdmin().verifyIdToken(String(body.idToken ?? ''));
      const email = String(decoded.email ?? '').toLowerCase();
      if (!decoded.email_verified || !isAdminEmail(email)) return NextResponse.json({ ok: false, error: 'A verified studio Google account is required.' }, { status: 403 });
      const user = await upsertUser(email, decoded.name, decoded.picture);
      await createSession(user);
      return NextResponse.json({ ok: true, next: '/admin' });
    } catch {
      return NextResponse.json({ ok: false, error: 'Google token verification failed.' }, { status: 401 });
    }
  }

  if (step === 'logout') {
    await destroySession();
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: false, error: 'Unknown step.' }, { status: 400 });
}
