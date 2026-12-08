import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { q, one } from '@/lib/db';
import { validateLevel, levelHash } from '@/lib/level-editor';
import { rateLimit } from '@/lib/db';

/* UGC levels: GET list, POST create (validated server-side). */

export async function GET(req: Request) {
  const url = new URL(req.url);
  const slug = url.searchParams.get('slug');
  if (slug) {
    const row = await one<{
      id: number; slug: string; title: string; author_id: string;
      doc: unknown; plays: number; likes: number; created_at: string;
    }>(
      `SELECT id, slug, title, author_id, doc, plays, likes, created_at::text
         FROM public.ugc_levels WHERE slug = $1 AND status = 'published'`,
      [slug]
    );
    if (!row) return NextResponse.json({ error: 'not-found' }, { status: 404 });
    return NextResponse.json({ level: row });
  }

  const limit = Math.min(50, Number(url.searchParams.get('limit') ?? 24) || 24);
  const rows = await q<{
    id: number; slug: string; title: string; plays: number; likes: number;
    author: string | null; created_at: string;
  }>(
    `SELECT l.id, l.slug, l.title, l.plays, l.likes,
            u.username AS author, l.created_at::text
       FROM public.ugc_levels l
       LEFT JOIN gameverse.users u ON u.id = l.author_id
      WHERE l.status = 'published'
      ORDER BY l.plays DESC, l.created_at DESC
      LIMIT $1`,
    [limit]
  );
  return NextResponse.json({ levels: rows });
}

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });

  // basic write throttle
  const gate = await rateLimit(`ugc:${user.id}`, 20, 3600);
  if (!gate) return NextResponse.json({ error: 'rate-limited' }, { status: 429 });

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: 'bad-json' }, { status: 400 });
  }

  const result = validateLevel(raw);
  if (!result.ok) {
    return NextResponse.json({ error: 'invalid-level', details: result.errors }, { status: 422 });
  }

  const level = result.level;
  const hash = levelHash(level);
  const base = (level.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'level')
    .slice(0, 40);
  const slug = `${base}-${hash.slice(0, 6)}`;

  const row = await one<{ id: number; slug: string }>(
    `INSERT INTO public.ugc_levels (author_id, slug, title, doc, hash, par, status)
     VALUES ($1, $2, $3, $4, $5, $6, 'published')
     ON CONFLICT (slug) DO UPDATE SET doc = EXCLUDED.doc, hash = EXCLUDED.hash,
       par = EXCLUDED.par, updated_at = now()
     RETURNING id, slug`,
    [user.id, slug, level.title, JSON.stringify(level), hash, level.par]
  );

  return NextResponse.json({
    ok: true,
    slug: row?.slug,
    warnings: result.warnings
  });
}
