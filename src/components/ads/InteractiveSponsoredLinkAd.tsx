import type { Lang } from '@/lib/i18n';

const PLACEMENTS = {
  first: {
    href: 'https://asiafilm.org/4/93b6e4001288bfcecf3d17af414f52bf',
    testId: 'interactive-sponsored-link-ad',
    dataLink: 'asiafilm-93b6e400'
  },
  second: {
    href: 'https://asiafilm.org/4/d843600d7632a988c35ed51802fa84db',
    testId: 'interactive-sponsored-link-ad-2',
    dataLink: 'asiafilm-d843600d'
  }
} as const;

type PlacementName = keyof typeof PLACEMENTS;

const COPY: Record<Lang, { label: string; title: string; body: string; cta: string }> = {
  en: {
    label: 'Sponsored',
    title: 'Interactive sponsored link',
    body: 'Shown here inside GameVerse when you enter. Clicking is optional and opens an external interactive advertising page in a new tab; offers may vary by country and device.',
    cta: 'Open interactive ad'
  },
  ar: {
    label: 'إعلان',
    title: 'رابط إعلاني تفاعلي',
    body: 'يظهر هنا داخل GameVerse عند دخولك. النقر اختياري ويفتح صفحة إعلانية تفاعلية خارجية في علامة تبويب جديدة؛ وقد تختلف العروض بحسب البلد والجهاز.',
    cta: 'افتح الإعلان التفاعلي'
  },
  fr: {
    label: 'Sponsorisé',
    title: 'Lien publicitaire interactif',
    body: 'Affiché ici dans GameVerse à votre arrivée. Le clic est facultatif et ouvre une page publicitaire interactive externe dans un nouvel onglet ; les offres peuvent varier selon le pays et l’appareil.',
    cta: 'Ouvrir la publicité interactive'
  },
  es: {
    label: 'Patrocinado',
    title: 'Enlace publicitario interactivo',
    body: 'Se muestra aquí dentro de GameVerse al entrar. Hacer clic es opcional y abre una página publicitaria interactiva externa en una pestaña nueva; las ofertas pueden variar según el país y el dispositivo.',
    cta: 'Abrir anuncio interactivo'
  },
  'pt-BR': {
    label: 'Patrocinado',
    title: 'Link publicitário interativo',
    body: 'Mostrado aqui dentro do GameVerse ao entrar. O clique é opcional e abre uma página publicitária interativa externa em uma nova aba; as ofertas podem variar por país e dispositivo.',
    cta: 'Abrir anúncio interativo'
  },
  tr: {
    label: 'Sponsorlu',
    title: 'Etkileşimli reklam bağlantısı',
    body: 'Giriş yaptığınızda burada GameVerse içinde gösterilir. Tıklamak isteğe bağlıdır ve yeni sekmede harici etkileşimli bir reklam sayfası açar; teklifler ülkeye ve cihaza göre değişebilir.',
    cta: 'Etkileşimli reklamı aç'
  },
  id: {
    label: 'Bersponsor',
    title: 'Tautan iklan interaktif',
    body: 'Ditampilkan di sini di dalam GameVerse saat Anda masuk. Klik bersifat opsional dan membuka halaman iklan interaktif eksternal di tab baru; penawaran dapat berbeda menurut negara dan perangkat.',
    cta: 'Buka iklan interaktif'
  }
};

/*
 * R131/R133 — owner-directed interactive sponsored entry links. Each is a
 * normal, clearly labelled in-flow anchor card: no script, iframe, preload,
 * redirect, popup or automatic request runs on GameVerse. A destination is
 * contacted only after a deliberate click. Server-side placement/consent
 * gating lives in the root layout and matches R129/R130.
 */
function InteractiveSponsoredLinkCard({
  lang,
  embedded = false,
  placement
}: {
  lang: Lang;
  embedded?: boolean;
  placement: PlacementName;
}) {
  const copy = COPY[lang] ?? COPY.en;
  const item = PLACEMENTS[placement];
  const card = (
    <div className="panel glow flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between" data-testid={item.testId} aria-label={copy.title}>
      <div className="min-w-0">
        <span className="badge" aria-label={copy.label}>{copy.label}</span>
        <h2 className="mt-2 text-base font-extrabold">{copy.title}</h2>
        <p className="mut mt-1 text-sm">{copy.body}</p>
      </div>
      <a
        className="btn green shrink-0"
        href={item.href}
        target="_blank"
        rel="sponsored nofollow noopener noreferrer"
        data-sponsored-link={item.dataLink}
      >
        {copy.cta} <span aria-hidden="true">↗</span>
      </a>
    </div>
  );

  if (embedded) return card;
  return (
    <section className="mx-auto w-full max-w-6xl px-4 pt-3" aria-label={copy.title}>
      {card}
    </section>
  );
}

export default function InteractiveSponsoredLinkAd({ lang, embedded = false }: { lang: Lang; embedded?: boolean }) {
  return <InteractiveSponsoredLinkCard lang={lang} embedded={embedded} placement="first" />;
}

export function SecondInteractiveSponsoredLinkAd({ lang, embedded = false }: { lang: Lang; embedded?: boolean }) {
  return <InteractiveSponsoredLinkCard lang={lang} embedded={embedded} placement="second" />;
}
