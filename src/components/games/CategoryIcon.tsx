/* Neon category glyphs (inline SVG, gradient stroke) — mirrors the mockup category tiles. */
export default function CategoryIcon({ slug, id }: { slug: string; id: string }) {
  const gid = `cg-${id}`;
  const stroke = `url(#${gid})`;
  const common = { fill: 'none', stroke, strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  let body: React.ReactNode;
  switch (slug) {
    case 'action': body = <path d="M14 3 6 15h6l-2 10 10-14h-6l2-8z" {...common} />; break;
    case 'racing': body = <><path d="M5 21v-6l3-6h9l3 6v6" {...common} /><path d="M5 15h15" {...common} /><circle cx="9" cy="18" r="1.6" {...common} /><circle cx="16" cy="18" r="1.6" {...common} /><path d="M9 9V5h5" {...common} /></>; break;
    case 'sports': body = <><circle cx="12" cy="12" r="9" {...common} /><path d="M12 3a13 13 0 0 1 0 18M3.5 9h17M3.5 15h17" {...common} /></>; break;
    case 'puzzle': body = <><path d="M10 4h4v3a2 2 0 1 0 4 0V4h2v6h-3a2 2 0 1 0 0 4h3v6h-6v-3a2 2 0 1 0-4 0v3H4v-6h3a2 2 0 1 0 0-4H4V4h6z" {...common} /></>; break;
    case 'adventure': body = <><circle cx="12" cy="12" r="9" {...common} /><path d="m15 9-2.2 5.2L9 15l2.2-5.2z" {...common} /></>; break;
    case 'strategy': body = <><path d="M12 3l8 4-8 4-8-4z" {...common} /><path d="M4 12l8 4 8-4M4 17l8 4 8-4" {...common} /></>; break;
    case 'multiplayer': body = <><circle cx="9" cy="9" r="3.4" {...common} /><path d="M3.5 20c.6-3.6 2.8-5.4 5.5-5.4S13.9 16.4 14.5 20" {...common} /><circle cx="17" cy="10" r="2.6" {...common} /><path d="M15.5 14.6c2.6.2 4.3 1.9 4.9 4.8" {...common} /></>; break;
    default: body = <><path d="M7 8h10a4 4 0 0 1 4 4v3a3 3 0 0 1-5.4 1.8L14 15h-4l-1.6 1.8A3 3 0 0 1 3 15v-3a4 4 0 0 1 4-4z" {...common} /><path d="M8.5 11v2.4M7.3 12.2h2.4" {...common} /><circle cx="15.6" cy="11.6" r=".9" fill={stroke} stroke="none" /><circle cx="17.6" cy="13.2" r=".9" fill={stroke} stroke="none" /></>; break;
  }
  return (
    <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="24" y2="24">
          <stop stopColor="#38bdf8" /><stop offset="1" stopColor="#a855f7" />
        </linearGradient>
      </defs>
      {body}
    </svg>
  );
}
