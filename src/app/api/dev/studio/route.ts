import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { one, exec } from '@/lib/db';
import { limits } from '@/lib/rate-limit';
import { getStudioForUser } from '@/lib/devportal';
import { z } from 'zod';

const studioSchema = z.object({
  studioName: z.string().trim().min(2).max(80),
  contactEmail: z.string().trim().toLowerCase().email().max(254),
  website: z.string().trim().max(300).optional().or(z.literal('')),
  bio: z.string().trim().max(1000).optional().or(z.literal('')),
  adPrefs: z.enum(['standard', 'none', 'rewarded-where-supported']).optional(),
  monetization: z.enum(['none', 'ads', 'premium-features', 'both']).optional()
});

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const studio = await getStudioForUser(user.id);
  return NextResponse.json({ studio });
}

/* Any signed-in user (Gmail-verified) can open a studio profile — this is what
   makes them a developer. Admins can have studios too. */
export async function PUT(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  if (!(await limits.devWrite(user.email))) return NextResponse.json({ error: 'Too many changes — try again later.' }, { status: 429 });
  const parsed = studioSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Studio name (2+ chars) and a valid contact email are required.' }, { status: 400 });
  const d = parsed.data;
  if (d.website && !/^https?:\/\/.+\..+/.test(d.website)) return NextResponse.json({ error: 'Website must be a full http(s) URL.' }, { status: 400 });
  const row = await one<{ id: number }>(
    `INSERT INTO gameverse.dev_studios (user_id, studio_name, contact_email, website, bio, ad_prefs, monetization)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (user_id) DO UPDATE SET
       studio_name = EXCLUDED.studio_name, contact_email = EXCLUDED.contact_email, website = EXCLUDED.website,
       bio = EXCLUDED.bio, ad_prefs = EXCLUDED.ad_prefs, monetization = EXCLUDED.monetization, updated_at = now()
     RETURNING id`,
    [user.id, d.studioName, d.contactEmail, d.website ?? '', d.bio ?? '', d.adPrefs ?? 'standard', d.monetization ?? 'none']
  );
  await exec(`INSERT INTO gameverse.system_events (kind, detail) VALUES ('studio_saved', $1)`, [JSON.stringify({ studioId: row!.id, email: user.email })]);
  return NextResponse.json({ ok: true, studioId: row!.id });
}
