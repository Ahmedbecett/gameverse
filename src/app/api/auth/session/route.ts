import { NextRequest, NextResponse } from 'next/server';
import { sessionSchema } from '@/lib/validation';
import { upsertUser, createSession, destroySession } from '@/lib/auth';
import { consumeCaptcha } from '@/lib/captcha';
import { limits } from '@/lib/rate-limit';

export async function POST() {
  /* Owner directive: player entry is Gmail code over Brevo only — Google OAuth disabled. */
  return NextResponse.json({ error: 'Google sign-in is disabled — sign in with your Gmail code.' }, { status: 410 });
}

export async function DELETE() {
  await destroySession();
  return NextResponse.json({ ok: true });
}
