import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { one, exec } from '@/lib/db';
import { limits } from '@/lib/rate-limit';
import { downloadSchema } from '@/lib/validation';

/* Logs a real download click and returns the official artifact URL for the browser to open.
   Open to both signed-in players and guests so official open-source downloads work immediately. */
export async function POST(req: NextRequest) {
  const user = await currentUser();
  const ip = req.headers.get('x-forwarded-for') ?? 'local';
  if (!(await limits.downloadLog(ip))) return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  const parsed = downloadSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
  const game = await one<{ id: number; download_assets: { label: string; url: string }[]; download_url: string | null }>(
    `SELECT id, download_assets, download_url FROM gameverse.games WHERE slug = $1 AND status = 'published'`,
    [parsed.data.slug]
  );
  if (!game) return NextResponse.json({ error: 'Game not found.' }, { status: 404 });
  const assets = Array.isArray(game.download_assets) ? game.download_assets : [];
  const url = assets[parsed.data.assetIndex ?? 0]?.url ?? game.download_url;
  if (!url || !/^https?:\/\//i.test(url)) return NextResponse.json({ error: 'No official source for this game.' }, { status: 404 });
  try {
    await exec(`INSERT INTO gameverse.downloads (user_id, game_id, source_url) VALUES ($1, $2, $3)`, [user?.id ?? null, game.id, url]);
  } catch (err) {
    console.error('[download-log]', err);
  }
  return NextResponse.json({ ok: true, url });
}
