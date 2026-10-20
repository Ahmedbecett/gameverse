import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { exec } from '@/lib/db';

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const { id } = await params;
  await exec(`DELETE FROM gameverse.favorites WHERE id = $1 AND user_id = $2`, [Number(id), user.id]);
  return NextResponse.json({ ok: true });
}
