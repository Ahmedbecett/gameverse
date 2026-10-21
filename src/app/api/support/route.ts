import { NextRequest, NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { limits } from '@/lib/rate-limit';
import { sendMail } from '@/lib/mail';
import { z } from 'zod';

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(254),
  message: z.string().trim().min(10).max(2000)
});

/* Public help-center contact form: stored in gameverse.support_messages and forwarded
   to the studio owner inbox over Brevo. No captcha wall here — rate limit per email + IP. */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Please fill name, a valid email and a message (10+ characters).' }, { status: 400 });
  const { name, email, message } = parsed.data;
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
  if (!(await limits.support(email)) || !(await limits.supportIp(ip))) {
    return NextResponse.json({ error: 'Too many messages. Try again later or use WhatsApp.' }, { status: 429 });
  }
  await q(`INSERT INTO gameverse.support_messages (name, email, message) VALUES ($1, $2, $3)`, [name, email, message]);
  const owner = process.env.ADMIN_EMAIL ?? 'ahmedbecetti41@gmail.com';
  await sendMail(owner, `GameVerse support: ${name}`, `From: ${name} <${email}>\n\n${message}\n\n— GameVerse help center`);
  return NextResponse.json({ ok: true });
}
