'use client';
import { useEffect, useRef, useState } from 'react';
import type { EngineHandle, EngineModule } from '@/games/engine-types';

const MODULES: Record<string, () => Promise<EngineModule>> = {
  'memory-grid': () => import('@/games/engines/memory-grid').then((m) => m.default),
  numfuse: () => import('@/games/engines/numfuse').then((m) => m.default),
  'pixel-trail': () => import('@/games/engines/pixel-trail').then((m) => m.default),
  'neon-lane': () => import('@/games/engines/neon-lane').then((m) => m.default)
};

type Labels = { score: string; restart: string; pause: string; fullscreen: string; game_over: string; loading: string; failed: string; controls: string };

export default function GameCanvas({ engineKey, slug, instructions, labels, touch }: {
  engineKey: string; slug: string; instructions: string; labels: Labels; touch: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<EngineHandle | null>(null);
  const [score, setScore] = useState(0);
  const [ended, setEnded] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const startedAt = useRef<number>(Date.now());

  useEffect(() => {
    let stopped = false;
    (async () => {
      try {
        const loader = MODULES[engineKey];
        if (!loader) throw new Error('unknown engine');
        const mod = await loader();
        if (stopped || !canvasRef.current) return;
        startedAt.current = Date.now();
        handleRef.current = mod.start(canvasRef.current, {
          onScore: (s) => setScore(s),
          onEnd: (s) => {
            setEnded(true);
            const durationSec = Math.max(1, Math.round((Date.now() - startedAt.current) / 1000));
            fetch('/api/play-sessions', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ slug, score: s, durationSec })
            }).catch(() => undefined);
          }
        });
        setState('ready');
      } catch {
        if (!stopped) setState('error');
      }
    })();
    return () => { stopped = true; handleRef.current?.stop(); handleRef.current = null; };
  }, [engineKey, slug]);

  const restart = () => {
    setEnded(false); setScore(0); startedAt.current = Date.now();
    handleRef.current?.restart();
  };

  return (
    <div className="panel glow p-3 md:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold" style={{ fontSize: 15 }}>{labels.score}: <span data-testid="live-score">{score}</span></p>
        <div className="flex gap-2">
          <button className="btn small green" onClick={restart}>{labels.restart}</button>
          <button className="btn ghost small" onClick={() => { const c = canvasRef.current; if (c) { if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined); else c.requestFullscreen?.().catch(() => undefined); } }}>
            {labels.fullscreen}
          </button>
        </div>
      </div>
      <div style={{ position: 'relative' }}>
        <canvas ref={canvasRef} data-engine={engineKey} style={{ width: '100%', aspectRatio: '16 / 9', display: 'block', borderRadius: 12, background: '#070b18', touchAction: 'none' }} aria-label={`Game canvas: ${engineKey}`} />
        {state === 'loading' ? <p className="mut" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>{labels.loading}</p> : null}
        {state === 'error' ? <p className="err" role="alert" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>{labels.failed}</p> : null}
        {ended ? (
          <p className="ok-msg" role="status" style={{ position: 'absolute', left: 0, right: 0, bottom: 10, textAlign: 'center', fontSize: 15 }}>
            {labels.game_over} — {labels.score} {score}
          </p>
        ) : null}
      </div>
      {touch ? (
        <div className="mt-3 flex justify-center gap-3 md:hidden">
          {(['left', 'right', 'jump'] as const).map((a) => (
            <button
              key={a}
              className="btn ghost small"
              style={{ minWidth: 74 }}
              onPointerDown={() => handleRef.current?.input?.(a, true)}
              onPointerUp={() => handleRef.current?.input?.(a, false)}
              onPointerLeave={() => handleRef.current?.input?.(a, false)}
            >
              {a === 'left' ? '◀' : a === 'right' ? '▶' : '⤒'}
            </button>
          ))}
        </div>
      ) : null}
      <p className="mut tiny mt-3"><strong>{labels.controls}:</strong> {instructions}</p>
    </div>
  );
}
