'use client';
import { useId } from 'react';

/* Blueprint AR-2 identity: violet→electric gradient rounded badge with a white
   gamepad glyph (deck page 1 mockup header logo). */
export default function BrandLogo({ size = 34 }: { size?: number }) {
  const id = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      style={{
        display: 'block',
        flexShrink: 0,
        borderRadius: Math.round(size * 0.27),
        boxShadow: '0 4px 14px -6px rgba(139, 92, 246, .75)'
      }}
    >
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="46" height="46" rx="13" fill={`url(#${id}g)`} />
      <rect x="1" y="1" width="46" height="46" rx="13" fill="none" stroke="rgba(255,255,255,.32)" strokeWidth="1.2" />
      <path
        d="M15 17h18a7 7 0 0 1 7 7v4.5a5 5 0 0 1-9 3L28.6 29h-9.2L17 31.5a5 5 0 0 1-9-3V24a7 7 0 0 1 7-7z"
        fill="none" stroke="#fff" strokeWidth="2.4" strokeLinejoin="round"
      />
      <path d="M16.5 22v5M14 24.5h5" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="30.5" cy="23" r="1.6" fill="#fff" />
      <circle cx="34" cy="26.5" r="1.6" fill="#fff" />
    </svg>
  );
}
