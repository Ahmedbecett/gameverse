import { NextRequest, NextResponse } from 'next/server';
import { createOtp, consumeOtp, createSession, upsertUser } from '@/lib/auth';
import { consumeCaptcha } from '@/lib/captcha';
import { limits } from '@/lib/rate-limit';
import { sendSms, smsOtpBody } from '@/lib/mail';
import { z } from 'zod';

const phoneSchema = z.string().regex(/^\+?[0-9]{8,15}$/);
const norm = (p: string) => p.replace(/[\s-]/g, '');

/* Phone sign-in: robot check → Brevo SMS code → verified session. Same OTP infrastructure as email. */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const step = String(body.step ?? 'request');
  const phone = norm(String(body.phone ?? ''));
  if (!phoneSchema.safeParse(phone).success) return NextResponse.json({ error: 'Invalid phone number (E.164, e.g. +213784302071).' }, { status: 400 });
  const key = `tel:${phone}`;

  if (step === 'request') {
    if (!(await consumeCaptcha(String(body.captchaId ?? ''), String(body.captchaAnswer ?? '')))) {
      return NextResponse.json({ error: 'Robot check failed — solve the code and try again.' }, { status: 400 });
    }
    if (!(await limits.otp(key))) return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
    const code = await createOtp(key);
    const sent = await sendSms(phone, smsOtpBody(code));
    if (!sent) return NextResponse.json({ error: 'SMS delivery is not enabled on this Brevo account right now — use Google sign-in instead.' }, { status: 502 });
    return NextResponse.json({ ok: true });
  }

  if (step === 'verify') {
    if (!(await limits.otpVerify(key))) return NextResponse.json({ error: 'Too many attempts.' }, { status: 429 });
    if (!(await consumeOtp(key, String(body.code ?? '')))) {
      return NextResponse.json({ error: 'Invalid or expired code.' }, { status: 401 });
    }
    const email = `tel+${phone.replace('+', '')}@phone.gameverse.app`;
    const user = await upsertUser(email, phone, undefined, phone);
    await createSession(user);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown step.' }, { status: 400 });
}
