import type { Lang } from '@/lib/i18n';

const HREF = 'https://data527.click/adee56bbb067f9a687eb/403f544be4/?placementName=defaultgameverse';

const COPY: Record<Lang, { label: string; title: string; body: string; cta: string }> = {
  en: {
    label: 'Sponsored',
    title: 'Sponsored external link',
    body: 'Opens an external advertising page in a new tab. The destination may vary by region and device, and nothing opens automatically.',
    cta: 'Open sponsored link'
  },
  ar: {
    label: 'إعلان',
    title: 'رابط إعلاني خارجي',
    body: 'يفتح صفحة إعلانية خارجية في علامة تبويب جديدة. قد تختلف الوجهة بحسب المنطقة والجهاز، ولا يفتح أي شيء تلقائياً.',
    cta: 'افتح الرابط الإعلاني'
  },
  fr: {
    label: 'Sponsorisé',
    title: 'Lien publicitaire externe',
    body: 'Ouvre une page publicitaire externe dans un nouvel onglet. La destination peut varier selon la région et l’appareil, et rien ne s’ouvre automatiquement.',
    cta: 'Ouvrir le lien sponsorisé'
  },
  es: {
    label: 'Patrocinado',
    title: 'Enlace publicitario externo',
    body: 'Abre una página publicitaria externa en una pestaña nueva. El destino puede variar según la región y el dispositivo, y nada se abre automáticamente.',
    cta: 'Abrir enlace patrocinado'
  },
  'pt-BR': {
    label: 'Patrocinado',
    title: 'Link publicitário externo',
    body: 'Abre uma página publicitária externa em uma nova aba. O destino pode variar por região e dispositivo, e nada abre automaticamente.',
    cta: 'Abrir link patrocinado'
  },
  tr: {
    label: 'Sponsorlu',
    title: 'Harici reklam bağlantısı',
    body: 'Yeni sekmede harici bir reklam sayfası açar. Hedef bölgeye ve cihaza göre değişebilir; hiçbir şey otomatik olarak açılmaz.',
    cta: 'Sponsorlu bağlantıyı aç'
  },
  id: {
    label: 'Bersponsor',
    title: 'Tautan iklan eksternal',
    body: 'Membuka halaman iklan eksternal di tab baru. Tujuannya dapat berbeda menurut wilayah dan perangkat, dan tidak ada yang terbuka otomatis.',
    cta: 'Buka tautan bersponsor'
  }
};

/*
 * R129 — owner-supplied sponsored SmartLink. The URL itself returns a
 * redirect page, not a banner creative or JavaScript tag, so GameVerse only
 * renders this clearly labelled link. It never loads or opens the destination
 * unless a visitor deliberately clicks it. Placement/consent gating is done
 * server-side in the root layout.
 */
export default function SponsoredLinkAd({ lang, embedded = false }: { lang: Lang; embedded?: boolean }) {
  const copy = COPY[lang] ?? COPY.en;
  const card = (
    <div className="panel glow flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between" data-testid="sponsored-link-ad" aria-label={copy.title}>
      <div className="min-w-0">
        <span className="badge" aria-label={copy.label}>{copy.label}</span>
        <h2 className="mt-2 text-base font-extrabold">{copy.title}</h2>
        <p className="mut mt-1 text-sm">{copy.body}</p>
      </div>
      <a
        className="btn green shrink-0"
        href={HREF}
        target="_blank"
        rel="sponsored nofollow noopener noreferrer"
        data-sponsored-link="data527-defaultgameverse"
      >
        {copy.cta} <span aria-hidden="true">↗</span>
      </a>
    </div>
  );
  if (embedded) return card;
  return (
    <section className="mx-auto w-full max-w-6xl px-4 pt-4" aria-label={copy.title}>
      {card}
    </section>
  );
}
