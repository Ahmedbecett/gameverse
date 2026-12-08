import { NextRequest, NextResponse } from 'next/server';
import { verifyApiKey } from '@/lib/devkeys';
import { listStudioSubmissions, type Submission } from '@/lib/devportal';
import { studioStats } from '@/lib/devstats';
import { rateLimit } from '@/lib/db';

/* Server-to-server endpoint for studios: authenticate with
   `Authorization: Bearer gvk_…` (create keys in the dashboard) and read your
   submissions + statistics. IP rate-limited on top of key verification. */
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') ?? 'local';
  if (!(await rateLimit(`devremote:${ip}`, 60, 3600))) {
    return NextResponse.json({ error: 'Rate limited.' }, { status: 429 });
  }
  const auth = req.headers.get('authorization') ?? '';
  const raw = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const identity = await verifyApiKey(raw);
  if (!identity) return NextResponse.json({ error: 'Invalid or revoked API key.' }, { status: 401 });

  const [submissions, stats] = await Promise.all([
    listStudioSubmissions(identity.studioId),
    studioStats(identity.studioId)
  ]);
  return NextResponse.json({
    ok: true,
    studio_id: identity.studioId,
    stats,
    submissions: submissions.map((s: Submission) => ({
      id: s.id, title: s.title, status: s.status, version: s.version,
      category_name: s.category_name ?? null, devices: s.devices,
      play_url: s.play_url, build_size: s.build_size, build_files: s.build_files,
      published_slug: s.published_slug ?? null,
      review_notes: s.review_notes, updated_at: s.updated_at, created_at: s.created_at
    }))
  });
}
