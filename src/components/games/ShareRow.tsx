import { site } from '@/lib/seo';
import { t, type Lang } from '@/lib/i18n';

/* R101-A3: real share links (no SDKs) — WhatsApp, Telegram, X. */
export default function ShareRow({ slug, title, lang }: { slug: string; title: string; lang: Lang }) {
  const url = `${site.url}/games/${slug}`;
  const text = `${title} — ${site.name}`;
  const links = [
    { name: 'WhatsApp', href: `https://wa.me/?text=${encodeURIComponent(text + ' ' + url)}`, color: '#25D366', d: 'M17.5 14.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.76-1.66-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.5 0 1.47 1.07 2.9 1.22 3.1.15.2 2.1 3.2 5.1 4.49.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.76-.72 2-1.42.25-.7.25-1.3.18-1.42-.07-.12-.27-.2-.57-.35z M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z' },
    { name: 'Telegram', href: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`, color: '#229ED9', d: 'M21.9 4.4 19 18.6c-.2 1-.8 1.2-1.6.8l-4.5-3.3-2.2 2.1c-.24.24-.44.44-.9.44l.32-4.6L18.6 6.5c.36-.32-.08-.5-.56-.18L7.7 12.9l-4.4-1.4c-.96-.3-.98-.96.2-1.42L20.6 3c.8-.3 1.5.18 1.3 1.4z' },
    { name: 'X', href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, color: '#e2e8f0', d: 'M17.8 3h3l-6.6 7.6L22 21h-6.1l-4.8-6.3L5.6 21h-3l7.1-8.1L2 3h6.3l4.3 5.7L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5z' }
  ];
  return (
    <div className="mt-3 flex items-center gap-2">
      <span className="tiny mut">{t(lang, 'share')}:</span>
      {links.map((l) => (
        <a key={l.name} href={l.href} target="_blank" rel="noopener noreferrer" aria-label={`Share on ${l.name}`}
          className="panel flex items-center justify-center no-underline" style={{ width: 34, height: 34 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill={l.color} aria-hidden="true"><path d={l.d} /></svg>
        </a>
      ))}
    </div>
  );
}
