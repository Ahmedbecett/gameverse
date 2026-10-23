import type { Lang } from '@/lib/i18n';

const COPY: Record<Lang, { label: string; title: string }> = {
  en: { label: 'Sponsored', title: 'Sponsored banner' },
  ar: { label: 'إعلان', title: 'لافتة إعلانية' },
  fr: { label: 'Sponsorisé', title: 'Bannière sponsorisée' },
  es: { label: 'Patrocinado', title: 'Banner patrocinado' },
  'pt-BR': { label: 'Patrocinado', title: 'Banner patrocinado' },
  tr: { label: 'Sponsorlu', title: 'Sponsorlu banner' },
  id: { label: 'Bersponsor', title: 'Banner bersponsor' }
};

/*
 * R130 — visible 300×600 owner-supplied banner placement. The third-party
 * tag itself lives only in /sponsored-banner and is embedded here without
 * allow-same-origin or top-navigation, so creative code stays isolated from
 * GameVerse pages and accounts while the banner remains clearly labelled.
 */
export default function SponsoredBannerAd({ lang }: { lang: Lang }) {
  const copy = COPY[lang] ?? COPY.en;
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-6" data-testid="sponsored-banner-ad" aria-label={copy.title}>
      <div className="panel glow mx-auto flex w-fit max-w-full flex-col items-center p-3">
        <div className="mb-3 flex w-full items-center justify-between gap-3">
          <span className="badge" aria-label={copy.label}>{copy.label}</span>
          <h2 className="text-sm font-extrabold">{copy.title}</h2>
          <span className="mut tiny" aria-hidden="true">300 × 600</span>
        </div>
        <iframe
          src="/sponsored-banner"
          title={copy.title}
          width={300}
          height={600}
          loading="eager"
          sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="strict-origin-when-cross-origin"
          data-sponsored-banner="data527-5633dc1d78"
          style={{
            width: 'min(300px, calc(100vw - 56px))',
            height: 'auto',
            aspectRatio: '1 / 2',
            border: 0,
            display: 'block',
            background: 'transparent'
          }}
        />
      </div>
    </section>
  );
}
