import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { q, exec } from '@/lib/db';
import { limits } from '@/lib/rate-limit';
import { z } from 'zod';

const patchSchema = z.object({ id: z.number().int().positive(), status: z.enum(['new', 'contacted', 'negotiating', 'signed', 'declined']) });

export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  const inquiries = await q(`SELECT * FROM gameverse.partnership_inquiries ORDER BY created_at DESC LIMIT 200`);
  return NextResponse.json({ inquiries });
}

export async function PATCH(req: NextRequest) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  if (!(await limits.adminWrite(admin.email))) return NextResponse.json({ error: 'Rate limited.' }, { status: 429 });
  const parsed = patchSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
  await exec(`UPDATE gameverse.partnership_inquiries SET status = $1 WHERE id = $2`, [parsed.data.status, parsed.data.id]);
  return NextResponse.json({ ok: true });
}
