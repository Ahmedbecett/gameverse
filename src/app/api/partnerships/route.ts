import { NextRequest, NextResponse } from 'next/server';
import { q, exec } from '@/lib/db';
import { limits } from '@/lib/rate-limit';
import { sendMail } from '@/lib/mail';
import { logSystemEvent } from '@/lib/achievements';
import { z } from 'zod';

const inquirySchema = z.object({
  company: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(254),
  website: z.string().trim().max(300).optional().or(z.literal('')),
  kind: z.enum(['html5-games', 'official-embeds', 'catalog-licensing', 'download-distribution', 'original-development', 'sponsored-games', 'exclusive-releases', 'ads-revenue-share', 'cross-promotion']),
  message: z.string().trim().min(20).max(4000)
});

/* Public partnership & licensing inquiry (spec §F). Stored, forwarded to the
   owner's business inbox, rate limited per email and IP. */
export async function POST(req: NextRequest) {
  const parsed = inquirySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Company, valid email, partnership type and a message (20+ characters) are required.' }, { status: 400 });
  }
  const d = parsed.data;
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
  if (!(await limits.partnership(d.email)) || !(await limits.partnershipIp(ip))) {
    await logSystemEvent('partnership_rate_limited', { email: d.email });
    return NextResponse.json({ error: 'Too many inquiries from this address — we already have it, or try again later.' }, { status: 429 });
  }
  if (d.website && !/^https?:\/\/.+\..+/.test(d.website)) return NextResponse.json({ error: 'Website must be a full http(s) URL.' }, { status: 400 });
  const row = await q<{ id: number }>(
    `INSERT INTO gameverse.partnership_inquiries (company, email, website, kind, message) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [d.company, d.email, d.website ?? '', d.kind, d.message]
  );
  const owner = process.env.ADMIN_EMAIL ?? 'ahmedbecetti41@gmail.com';
  await sendMail(owner, `GameVerse partnership inquiry: ${d.company} (${d.kind})`,
    `Company: ${d.company}\nEmail: ${d.email}\nWebsite: ${d.website || '—'}\nType: ${d.kind}\n\n${d.message}\n\n— GameVerse partnership center (inquiry #${row[0]?.id})`);
  await logSystemEvent('partnership_inquiry', { id: row[0]?.id, company: d.company, kind: d.kind });
  return NextResponse.json({ ok: true, id: row[0]?.id });
}
