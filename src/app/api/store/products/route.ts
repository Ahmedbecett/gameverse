import { NextResponse } from 'next/server';
import { listPublishedProducts } from '@/lib/store';
import { prefs } from '@/lib/prefs';

/* Public product catalogue. Prices come from the DB, never from the client. */
export async function GET() {
  const { lang } = await prefs();
  const products = await listPublishedProducts(lang);
  return NextResponse.json({ products });
}
