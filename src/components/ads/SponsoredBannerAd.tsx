'use client';

import { useEffect, useRef, useState } from 'react';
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
 * R130/R132 — owner-supplied 300×600 banner, displayed in a large stage.
 * The third-party tag itself still lives only in /sponsored-banner and is
 * embedded without allow-same-origin or top-navigation. R132 only scales
 * that already-isolated 300×600 frame to the available stage width (up to
 * 600 CSS px); it does not change the tag, its bid size or its sandbox.
 */
export default function SponsoredBannerAd({ lang, embedded = false }: { lang: Lang; embedded?: boolean }) {
  const copy = COPY[lang] ?? COPY.en;
  const stageRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const update = () => setScale(Math.max(0.1, stage.clientWidth / 300));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  const banner = (
    <div data-testid="sponsored-banner-ad" aria-label={copy.title}>
      <div className="mb-3 flex w-full items-center justify-between gap-3">
        <span className="badge" aria-label={copy.label}>{copy.label}</span>
        <h2 className="text-sm font-extrabold">{copy.title}</h2>
        <span className="mut tiny" aria-hidden="true">300 × 600</span>
      </div>
      <div
        ref={stageRef}
        className="relative mx-auto w-full overflow-hidden rounded-xl"
        style={{ maxWidth: 600, aspectRatio: '1 / 2' }}
        data-sponsored-banner-stage="large"
      >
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
            position: 'absolute',
            left: '50%',
            top: 0,
            width: 300,
            height: 600,
            border: 0,
            display: 'block',
            background: 'transparent',
            transform: `translateX(-50%) scale(${scale})`,
            transformOrigin: 'top center'
          }}
        />
      </div>
    </div>
  );

  if (embedded) return banner;
  return (
    <section className="mx-auto w-full max-w-7xl px-3 py-8 sm:px-4" aria-label={copy.title}>
      <div className="panel glow mx-auto flex min-h-[88svh] w-full flex-col justify-center p-4 sm:p-6">
        {banner}
      </div>
    </section>
  );
}
