import Link from 'next/link';
import { site } from '@/lib/seo';

export type Crumb = { href?: string; label: string };

/* Breadcrumb navigation (spec §5) — visible trail + schema.org BreadcrumbList JSON-LD. */
export default function Breadcrumbs({ items }: { items: Crumb[] }) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.label,
      ...(it.href ? { item: `${site.url}${it.href}` } : {})
    }))
  };
  return (
    <>
      <nav className="tiny mut mb-3" aria-label="Breadcrumb" data-testid="breadcrumbs">
        {items.map((it, i) => (
          <span key={i}>
            {i > 0 ? <span aria-hidden="true"> / </span> : null}
            {it.href ? <Link className="navlink" href={it.href}>{it.label}</Link> : <span>{it.label}</span>}
          </span>
        ))}
      </nav>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}
