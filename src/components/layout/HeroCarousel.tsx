'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

export type Slide = { title: string; sub: string; cover: string; href: string; cta: string };

/* Mockup hero: rotating art carousel with arrows + dots, neon overlay, CTA buttons. */
export default function HeroCarousel({ slides, browse }: { slides: Slide[]; browse: string }) {
  const [i, setI] = useState(0);
  const n = Math.max(slides.length, 1);
  useEffect(() => {
    const id = window.setInterval(() => setI((v) => (v + 1) % n), 6500);
    return () => window.clearInterval(id);
  }, [n]);
  const go = (d: number) => setI((v) => (v + d + n) % n);
  const s = slides[i] ?? slides[0];
  if (!s) return null;
  return (
    <div className="relative overflow-hidden" style={{ borderRadius: 20, border: '1px solid var(--line)' }} data-testid="hero-carousel">
      {slides.map((sl, idx) => (
        <div
          key={idx}
          aria-hidden={idx !== i}
          style={{
            position: 'absolute', inset: 0, opacity: idx === i ? 1 : 0, transition: 'opacity .7s ease',
            background: `url(${sl.cover}) center/cover no-repeat`
          }}
        />
      ))}
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(95deg, color-mix(in srgb, var(--bg) 94%, transparent) 28%, color-mix(in srgb, var(--violet) 26%, transparent) 78%, color-mix(in srgb, var(--electric) 22%, transparent))' }} />
      <div className="relative px-6 py-12 md:px-12 md:py-16" style={{ minHeight: 300 }}>
        <h2 className="text-3xl font-extrabold tracking-tight md:text-5xl" style={{ maxWidth: 560 }}>{s.title}</h2>
        <p className="mt-3 font-semibold" style={{ color: 'var(--electric)', maxWidth: 520 }}>{s.sub}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link className="btn" href={s.href}>{s.cta} ←</Link>
          <Link className="btn ghost" href="/games">{browse}</Link>
        </div>
      </div>
      <button type="button" onClick={() => go(-1)} aria-label="Previous slide"
        className="btn ghost small" style={{ position: 'absolute', top: '50%', insetInlineStart: 10, transform: 'translateY(-50%)', borderRadius: 999, width: 38, height: 38, padding: 0 }}>‹</button>
      <button type="button" onClick={() => go(1)} aria-label="Next slide"
        className="btn ghost small" style={{ position: 'absolute', top: '50%', insetInlineEnd: 10, transform: 'translateY(-50%)', borderRadius: 999, width: 38, height: 38, padding: 0 }}>›</button>
      <div className="flex justify-center gap-2" style={{ position: 'absolute', bottom: 12, insetInlineStart: 0, insetInlineEnd: 0 }}>
        {slides.map((_, idx) => (
          <button key={idx} type="button" onClick={() => setI(idx)} aria-label={`Slide ${idx + 1}`}
            style={{ width: idx === i ? 22 : 8, height: 8, borderRadius: 999, border: 0, cursor: 'pointer', background: idx === i ? 'var(--violet)' : 'color-mix(in srgb, var(--text) 30%, transparent)', transition: 'all .3s ease' }} />
        ))}
      </div>
    </div>
  );
}
