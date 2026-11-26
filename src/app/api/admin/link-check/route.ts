import { NextRequest, NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/auth';
import { q, exec } from '@/lib/db';
import { z } from 'zod';

const body = z.object({ gameId: z.number().int().optional() });

/* Real HTTP verification of official download pages; stores the observed status. */
export async function POST(req: NextRequest) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin only.' }, { status: 403 });
  const parsed = body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
  const rows = await q<{ id: number; download_url: string | null }>(
    parsed.data.gameId
      ? `SELECT id, download_url FROM gameverse.games WHERE id = $1`
      : `SELECT id, download_url FROM gameverse.games WHERE download_url IS NOT NULL`,
    parsed.data.gameId ? [parsed.data.gameId] : []
  );
  const results: { id: number; status: string }[] = [];
  for (const r of rows) {
    let status = 'broken';
    if (r.download_url) {
      try {
        const res = await fetch(r.download_url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(15000) });
        status = res.ok ? 'ok' : 'broken';
      } catch { status = 'broken'; }
    } else status = 'unchecked';
    await exec(`UPDATE gameverse.games SET link_status = $1, link_checked_at = now() WHERE id = $2`, [status, r.id]);
    results.push({ id: r.id, status });
  }
  return NextResponse.json({ ok: true, results });
}
