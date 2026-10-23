import type { Lang } from '@/lib/i18n';
import SponsoredBannerAd from './SponsoredBannerAd';
import SponsoredLinkAd from './SponsoredLinkAd';
import InteractiveSponsoredLinkAd, { SecondInteractiveSponsoredLinkAd } from './InteractiveSponsoredLinkAd';

const COPY: Record<Lang, { label: string; title: string; body: string; continueLabel: string }> = {
  en: {
    label: 'Sponsored',
    title: 'Large sponsored page',
    body: 'External ads are grouped in this large, clearly separated section. Their buttons are not GameVerse Play or Download buttons, and clicking an ad is always optional.',
    continueLabel: 'Continue to GameVerse'
  },
  ar: {
    label: 'إعلان',
    title: 'صفحة إعلانية كبيرة',
    body: 'تُعرض الإعلانات الخارجية في هذا القسم الكبير والمنفصل بوضوح. أزرارها ليست أزرار لعب أو تنزيل رسمية من GameVerse، والنقر عليها اختياري دائماً.',
    continueLabel: 'المتابعة إلى GameVerse'
  },
  fr: {
    label: 'Sponsorisé',
    title: 'Grande page sponsorisée',
    body: 'Les publicités externes sont regroupées dans cette grande section clairement séparée. Leurs boutons ne sont pas les boutons Jouer ou Télécharger de GameVerse, et le clic reste toujours facultatif.',
    continueLabel: 'Continuer vers GameVerse'
  },
  es: {
    label: 'Patrocinado',
    title: 'Página patrocinada grande',
    body: 'Los anuncios externos se agrupan en esta sección grande y claramente separada. Sus botones no son los botones Jugar o Descargar de GameVerse, y hacer clic siempre es opcional.',
    continueLabel: 'Continuar a GameVerse'
  },
  'pt-BR': {
    label: 'Patrocinado',
    title: 'Página patrocinada grande',
    body: 'Os anúncios externos estão agrupados nesta seção grande e claramente separada. Seus botões não são os botões Jogar ou Baixar do GameVerse, e clicar é sempre opcional.',
    continueLabel: 'Continuar para o GameVerse'
  },
  tr: {
    label: 'Sponsorlu',
    title: 'Büyük sponsorlu sayfa',
    body: 'Harici reklamlar bu büyük ve açıkça ayrılmış bölümde gruplandırılmıştır. Düğmeleri GameVerse Oyna veya İndir düğmeleri değildir ve tıklamak her zaman isteğe bağlıdır.',
    continueLabel: "GameVerse'e devam et"
  },
  id: {
    label: 'Bersponsor',
    title: 'Halaman bersponsor besar',
    body: 'Iklan eksternal dikelompokkan dalam bagian besar yang terpisah dengan jelas ini. Tombolnya bukan tombol Main atau Unduh GameVerse, dan mengklik selalu opsional.',
    continueLabel: 'Lanjut ke GameVerse'
  }
};

/*
 * R132 — large in-flow sponsored showcase for GameVerse's main discovery
 * and game/download browsing surfaces. It consolidates the existing R129,
 * R130 and R131 placements into one clearly separated page-sized section.
 * It is not a modal or gate: the header and footer both expose a direct
 * Continue link to #main, and no GameVerse action requires an ad click.
 */
export default function SponsoredShowcase({ lang }: { lang: Lang }) {
  const copy = COPY[lang] ?? COPY.en;
  return (
    <section className="mx-auto w-full max-w-7xl scroll-mt-24 px-3 pt-4 sm:px-4" data-testid="sponsored-showcase" aria-label={copy.title}>
      <div className="panel glow flex min-h-[92svh] flex-col p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 max-w-3xl">
            <span className="badge" aria-label={copy.label}>{copy.label}</span>
            <h2 className="mt-2 text-2xl font-black sm:text-3xl">{copy.title}</h2>
            <p className="mut mt-2 text-sm leading-6">{copy.body}</p>
          </div>
          <a className="btn ghost shrink-0" href="#main" data-sponsored-continue="top">
            {copy.continueLabel} <span aria-hidden="true">↓</span>
          </a>
        </div>

        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,600px)_minmax(320px,1fr)]">
          <SponsoredBannerAd lang={lang} embedded />
          <div className="flex min-w-0 flex-col gap-4">
            <SponsoredLinkAd lang={lang} embedded />
            <InteractiveSponsoredLinkAd lang={lang} embedded />
            <SecondInteractiveSponsoredLinkAd lang={lang} embedded />
          </div>
        </div>

        <div className="mt-auto flex justify-center pt-6">
          <a className="btn" href="#main" data-sponsored-continue="bottom">
            {copy.continueLabel} <span aria-hidden="true">↓</span>
          </a>
        </div>
      </div>
    </section>
  );
}
