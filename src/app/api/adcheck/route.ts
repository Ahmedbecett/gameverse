import type { NextRequest } from 'next/server';
import { partnerById } from '@/lib/adPartners';
import { canonicalOrigin } from '@/lib/origin';

/*
 * R137 — /api/adcheck?p=<partner>: server-side probe of a partner's tag.
 *
 * Fetches the network's script exactly like a real mobile visitor would
 * (mobile UA + our own Referer) and reports status/byte count back to
 * /adtest. This separates network-side states (0 bytes = zone inactive,
 * site unapproved, campaign paused) from client-side states (no fill for
 * this geo/device, ad blocker). Only partners configured by the owner in
 * GV_AD_PARTNERS can be probed — arbitrary URLs are never fetched.
 */
export const dynamic = 'force-dynamic';
export const revalidate = 0;

const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 13; SM-A536B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36';

const NO_STORE = {
  headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }
} as const;

export async function GET(req: NextRequest) {
  const partner = partnerById(req.nextUrl.searchParams.get('p') ?? '');
  if (!partner) {
    return Response.json({ ok: false, error: 'unknown partner' }, { status: 404 });
  }

  const started = Date.now();
  try {
    const referer = `${canonicalOrigin()}/`;
    const res = await fetch(partner.src, {
      cache: 'no-store',
      redirect: 'follow',
      headers: {
        'User-Agent': MOBILE_UA,
        Referer: referer,
        Accept: '*/*'
      }
    });
    const body = await res.text();
    return Response.json(
      {
        ok: true,
        partner: partner.name,
        status: res.status,
        bytes: body.length,
        empty: body.length === 0,
        contentType: res.headers.get('content-type'),
        ms: Date.now() - started
      },
      NO_STORE
    );
  } catch (err) {
    return Response.json(
      {
        ok: false,
        partner: partner.name,
        error: err instanceof Error ? err.message : 'fetch failed'
      },
      NO_STORE
    );
  }
}
