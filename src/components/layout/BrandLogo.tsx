import { useId } from 'react';

/*
 * Brand mark per the Global Platform Blueprint (AR deck): an orange fox head
 * cradling a white gamepad — the platform's single visual identity, used in
 * the header, the footer and the join CTA. "Game" stays neutral, "Verse"
 * carries the brand orange.
 */
export default function BrandLogo({ size = 30 }: { size?: number }) {
  const gid = `gvb${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      {/* fox head: two pointed ears + rounded cheeks */}
      <path
        d="M13 5 L20.5 10.2 Q24 9.2 27.5 10.2 L35 5 L38.2 15.4 Q44 20.4 44 28 C44 38.5 35 45 24 45 C13 45 4 38.5 4 28 Q4 20.4 9.8 15.4 Z"
        fill={`url(#${gid})`}
      />
      {/* white gamepad */}
      <rect x="11.5" y="22.5" width="25" height="13.5" rx="6.75" fill="#ffffff" />
      <circle cx="18.6" cy="29.2" r="1.9" fill="#ea580c" />
      <circle cx="29.2" cy="27" r="1.5" fill="#ea580c" />
      <circle cx="32.4" cy="31" r="1.5" fill="#ea580c" />
      <defs>
        <linearGradient id={gid} x1="4" y1="5" x2="44" y2="45" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fb923c" />
          <stop offset="1" stopColor="#ea580c" />
        </linearGradient>
      </defs>
    </svg>
  );
}
