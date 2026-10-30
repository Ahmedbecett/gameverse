import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { libraryFor } from '@/lib/store';
import { prefs } from '@/lib/prefs';

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'auth-required' }, { status: 401 });
  const { lang } = await prefs();
  return NextResponse.json({ items: await libraryFor(user, lang) });
}
