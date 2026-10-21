import { NextRequest, NextResponse } from 'next/server';
import { createOtp, consumeOtp, createSession, upsertUser } from '@/lib/auth';
import { consumeCaptcha } from '@/lib/captcha';
import { limits } from '@/lib/rate-limit';
import { sendMail } from '@/lib/mail';
import { award } from '@/lib/achievements';
import { z } from 'zod';

const emailSchema = z.string().email().max(254);

const playerOtpBody = (code: string) =>
  `Your GameVerse verification code is: ${code}\n\nIt expires in 10 minutes and grants access to playing, downloads, favorites and reviews.\nIf you did not request it, ignore this email.\n\n— GameVerse`;

/* Player entry by email code over Brevo — same proven OTP infrastructure as the studio admin gate.
   Verification proves inbox ownership; captcha + rate limits prevent abuse of the sender. */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const step = String(body.step ?? 'request');
  const email = String(body.email ?? '').trim().toLowerCase();
  if (!emailSchema.safeParse(email).success) return NextResponse.json({ error: 'Invalid email address.' }, { status: 400 });
  if (!email.endsWith('@gmail.com')) return NextResponse.json({ error: 'Registration is Gmail-only — please use your Gmail address.' }, { status: 400 });

  if (step === 'request') {
    if (!(await consumeCaptcha(String(body.captchaId ?? ''), String(body.captchaAnswer ?? '')))) {
      return NextResponse.json({ error: 'Robot check failed — solve the code and try again.' }, { status: 400 });
    }
    if (!(await limits.otp(email))) return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
    const code = await createOtp(email);
    const sent = await sendMail(email, 'Your GameVerse access code', playerOtpBody(code));
    if (!sent) return NextResponse.json({ error: 'Could not send the code right now — try again or use Google.' }, { status: 502 });
    return NextResponse.json({ ok: true });
  }

  if (step === 'verify') {
    if (!(await limits.otpVerify(email))) return NextResponse.json({ error: 'Too many attempts.' }, { status: 429 });
    if (!(await consumeOtp(email, String(body.code ?? '')))) {
      return NextResponse.json({ error: 'Invalid or expired code.' }, { status: 401 });
    }
    const user = await upsertUser(email);
    await award(user.id, 'newcomer');
    await createSession(user);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown step.' }, { status: 400 });
}
