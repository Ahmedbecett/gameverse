import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { one } from '@/lib/db';
import { getSubmission } from '@/lib/devportal';
import { logSystemEvent } from '@/lib/achievements';

type Params = { params: Promise<{ id: string; path: string[] }> };

/* Hardened serving route for developer-uploaded HTML5 builds.
   - Only published submissions are publicly reachable; the owning studio and
     admins can preview during review.
   - Documents/scripts get a CSP `sandbox` header → the build runs in an opaque
     origin: no access to GameVerse cookies, storage, or DOM, even if malicious.
   - Images/audio/fonts are served with nosniff but without sandbox (safe types). */
export async function GET(req: NextRequest, { params }: Params) {
  const { id: idStr, path } = await params;
  const id = Number(idStr);
  if (!Number.isInteger(id) || id <= 0 || !path?.length) return NextResponse.json({ error: 'Bad request.' }, { status: 400 });
  const s = await getSubmission(id);
  if (!s) return NextResponse.json({ error: 'Not found.' }, { status: 404 });

  const isPublic = s.status === 'published';
  if (!isPublic) {
    const user = await currentUser();
    const owner = user && (user.role === 'admin' || (await one(`SELECT 1 FROM gameverse.dev_studios st WHERE st.id = $1 AND st.user_id = $2`, [s.studio_id, user.id])));
    if (!owner) return NextResponse.json({ error: 'Not available.' }, { status: 404 });
  }

  const rel = path.map(decodeURIComponent).join('/');
  if (rel.split('/').includes('..')) return NextResponse.json({ error: 'Bad path.' }, { status: 400 });
  const file = await one<{ mime: string; size: number; data: Buffer }>(
    `SELECT mime, size, data FROM gameverse.dev_build_files WHERE submission_id = $1 AND path = $2`,
    [id, rel]
  );
  if (!file) {
    await logSystemEvent('dev_build_miss', { submissionId: id, path: rel.slice(0, 200) });
    return NextResponse.json({ error: 'File not found in build.' }, { status: 404 });
  }
  const isDoc = /text\/html|javascript|json|xml|svg/.test(file.mime);
  const headers: Record<string, string> = {
    'Content-Type': file.mime,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': isPublic ? 'public, max-age=300' : 'no-store'
  };
  if (isDoc) {
    // Opaque-origin sandbox: scripts run, but the frame cannot touch GameVerse's origin.
    headers['Content-Security-Policy'] = 'sandbox allow-scripts allow-forms allow-modals allow-popups allow-pointer-lock';
  }
  return new NextResponse(new Uint8Array(file.data), { status: 200, headers });
}
