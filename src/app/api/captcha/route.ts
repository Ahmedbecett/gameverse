import { NextRequest, NextResponse } from 'next/server';
import { createCaptcha } from '@/lib/captcha';
import { rateLimit } from '@/lib/db';

export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') ?? 'local';
  if (!(await rateLimit(`captcha:${ip}`, 30, 600))) {
    return NextResponse.json({ error: 'Too many captchas.' }, { status: 429 });
  }
  const { id, svg } = await createCaptcha();
  return NextResponse.json({ id, svg }, { headers: { 'Cache-Control': 'no-store' } });
}
