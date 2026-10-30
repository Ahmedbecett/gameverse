import { adPartners } from '@/lib/adPartners';
import AdTestBoard from '@/components/ads/AdTestBoard';

/*
 * R137 — /adtest: instant self-test for every configured partner.
 * Server-rendered list (names + heights only, never the raw tag), live board
 * on the client. noindex, force-dynamic, outside navigation.
 */
export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Ad tag self-test',
  robots: { index: false, follow: false, nocache: true }
};

export default function AdTestPage() {
  const partners = adPartners.map((p) => ({ name: p.name, height: p.height }));
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Ad tag self-test</h1>
      <p className="mut mt-2 text-sm">
        Loads every configured third-party partner through the real production path and asks
        our server what the network returns for the tag.
      </p>
      <div className="mt-6">
        <AdTestBoard partners={partners} />
      </div>
    </div>
  );
}
