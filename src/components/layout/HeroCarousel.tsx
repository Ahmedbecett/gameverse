'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

export type Slide = { title: string; sub: string; cover: string; href: string; cta: string };

/* Mockup hero: rotating art carousel with arrows + dots, neon overlay, CTA buttons.
   Mobile: native-feel touch swipe (horizontal delta > 45px) + swipe edge fades. */
export default function HeroCarousel({ slides, browse, isRtl = false }: { slides: Slide[]; browse: string; isRtl?: boolean }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const touchY = useRef<number | null>(null);
  const n = Math.max(slides.length, 1);
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => setI((v) => (v + 1) % n), 6500);
    return () => window.clearInterval(id);
  }, [n, paused]);
  const go = (d: number) => setI((v) => (v + d + n) % n);
  const onTouchStart = (e: React.TouchEvent) => {
    touchX.current = e.touches[0].clientX;
    touchY.current = e.touches[0].clientY;
    setPaused(true);
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchX.current === null || touchY.current === null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    const dy = e.changedTouches[0].clientY - touchY.current;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      const next = isRtl ? (dx > 0 ? 1 : -1) : (dx < 0 ? 1 : -1);
      go(next);
    }
    touchX.current = touchY.current = null;
    window.setTimeout(() => setPaused(false), 4000);
  };
  const s = slides[i] ?? slides[0];
  if (!s) return null;
  const arrow = isRtl ? '←' : '→';
  return (
    <div className="hero-carousel relative overflow-hidden" style={{ borderRadius: 20, border: '1px solid var(--line)', touchAction: 'pan-y' }}
      data-testid="hero-carousel" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {/* swipe edge fades (visible cue that the banner is swipeable) */}
      <div aria-hidden="true" className="swipe-fade" style={{ insetInlineStart: 0 }} />
      <div aria-hidden="true" className="swipe-fade flip" style={{ insetInlineEnd: 0 }} />
      {slides.map((sl, idx) => (
        <div
          key={idx}
          aria-hidden={idx !== i}
          style={{
            position: 'absolute', inset: 0, opacity: idx === i ? 1 : 0, transition: 'opacity .7s ease',
            background: sl.cover ? `url(${sl.cover}) center/cover no-repeat` : 'var(--panel)'
          }}
        />
      ))}
      <div className="hero-scrim" aria-hidden="true" />
      <div className="hero-slide-body relative flex flex-col justify-center">
        <h2 className="text-3xl font-extrabold tracking-tight md:text-5xl" style={{ maxWidth: 560, lineHeight: 1.15 }}>{s.title}</h2>
        <p className="mt-3 font-semibold" style={{ color: 'var(--electric)', maxWidth: 520, lineHeight: 1.5 }}>{s.sub}</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link className="btn" href={s.href}>
            <span>{s.cta}</span>
            <span aria-hidden="true">{arrow}</span>
          </Link>
          <Link className="btn ghost" href="/games">{browse}</Link>
        </div>
      </div>
      <button type="button" onClick={() => go(-1)} aria-label="Previous slide" className="hero-arrow hero-arrow-prev">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="flip-rtl" aria-hidden="true">
          <path d="m15 18-6-6 6-6" />
        </svg>
      </button>
      <button type="button" onClick={() => go(1)} aria-label="Next slide" className="hero-arrow hero-arrow-next">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="flip-rtl" aria-hidden="true">
          <path d="m9 18 6-6-6-6" />
        </svg>
      </button>
      <div className="hero-dots">
        {slides.map((_, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setI(idx)}
            aria-label={`Slide ${idx + 1}`}
            aria-current={idx === i ? 'true' : undefined}
            className={`hero-dot${idx === i ? ' is-active' : ''}`}
          />
        ))}
      </div>
    </div>
  );
}
