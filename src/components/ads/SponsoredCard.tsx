import type { Lang } from '@/lib/i18n';
import { sponsoredLinks } from '@/lib/ads';

const COPY: Record<Lang, { label: string; body: string }> = {
  en: { label: 'Sponsored', body: 'Paid partner link — opens in a new tab. Nothing opens automatically.' },
  ar: { label: 'إعلان', body: 'رابط شريك مدفوع — يفتح في تبويب جديد. لا يفتح أي شيء تلقائياً.' },
  fr: { label: 'Sponsorisé', body: 'Lien partenaire payant — s’ouvre dans un nouvel onglet. Rien ne s’ouvre automatiquement.' },
  es: { label: 'Patrocinado', body: 'Enlace de socio de pago — se abre en una pestaña nueva. Nada se abre automáticamente.' },
  'pt-BR': { label: 'Patrocinado', body: 'Link de parceiro pago — abre em nova aba. Nada abre automaticamente.' },
  tr: { label: 'Sponsorlu', body: 'Ücretli iş ortağı bağlantısı — yeni sekmede açılır. Hiçbir şey otomatik açılmaz.' },
  id: { label: 'Bersponsor', body: 'Tautan mitra berbayar — terbuka di tab baru. Tidak ada yang terbuka otomatis.' }
};

/*
 * R134 — compact, clearly labelled partner card.
 * Replaces the previous full-page (~92svh) sponsored showcase, the sandboxed
 * 300×600 third-party banner and the three hardcoded smart links.
 *
 * Guarantees:
 *  - zero requests, zero scripts, zero iframes: only plain <a> elements;
 *  - links come from NEXT_PUBLIC_GV_SPONSORED_LINKS (validated https://), so an
 *    unset variable renders nothing;
 *  - max two cards, rendered in-flow and never as a gate over the page content;
 *  - rel="sponsored nofollow noopener noreferrer" + target="_blank".
 */
export default function SponsoredCard({ lang, className = '' }: { lang: Lang; className?: string }) {
  if (sponsoredLinks.length === 0) return null;
  const copy = COPY[lang] ?? COPY.en;

  return (
    <aside
      className={`mx-auto w-full max-w-6xl px-4 pt-4 ${className}`}
      aria-label={copy.label}
      data-testid="sponsored-card"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {sponsoredLinks.map((link) => (
          <div key={link.href} className="panel flex items-center justify-between gap-3 p-3">
            <div className="min-w-0">
              <span className="badge">{copy.label}</span>
              <p className="mt-1 truncate text-sm font-bold">{link.title}</p>
              <p className="mut tiny truncate">{link.note ?? copy.body}</p>
            </div>
            <a
              className="btn ghost shrink-0"
              href={link.href}
              target="_blank"
              rel="sponsored nofollow noopener noreferrer"
              data-sponsored-link={link.href}
            >
              {link.title} <span aria-hidden="true">↗</span>
            </a>
          </div>
        ))}
      </div>
    </aside>
  );
}
