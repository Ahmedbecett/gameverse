'use client';
import { useEffect, useRef, useState } from 'react';
import type { EngineHandle, EngineModule } from '@/games/engine-types';
import { audio } from '@/games/fx';

const MODULES: Record<string, () => Promise<EngineModule>> = {
  'meteor-catch': () => import('@/games/engines/meteor-catch').then((m) => m.default),
  'memory-grid': () => import('@/games/engines/memory-grid').then((m) => m.default),
  numfuse: () => import('@/games/engines/numfuse').then((m) => m.default),
  'pixel-trail': () => import('@/games/engines/pixel-trail').then((m) => m.default),
  'neon-lane': () => import('@/games/engines/neon-lane').then((m) => m.default),
  'shadow-dash': () => import('@/games/engines/shadow-dash').then((m) => m.default),
  'jewel-quest': () => import('@/games/engines/jewel-quest').then((m) => m.default),
  'nitro-street': () => import('@/games/engines/nitro-street').then((m) => m.default),
  'orbit-catch': () => import('@/games/engines/orbit-catch').then((m) => m.default),
  'brick-storm': () => import('@/games/engines/brick-storm').then((m) => m.default),
  'pixel-peaks': () => import('@/games/engines/pixel-peaks').then((m) => m.default),
  'star-siege': () => import('@/games/engines/star-siege').then((m) => m.default),
  'rune-bastion': () => import('@/games/engines/rune-bastion').then((m) => m.default),
  'pocket-putt': () => import('@/games/engines/pocket-putt').then((m) => m.default),
  'nova-horde': () => import('@/games/engines/nova-horde').then((m) => m.default),
  'crate-courier': () => import('@/games/engines/crate-courier').then((m) => m.default),
  'silver-tilt': () => import('@/games/engines/silver-tilt').then((m) => m.default),
  'dune-duel': () => import('@/games/engines/dune-duel').then((m) => m.default),
  'prism-pop': () => import('@/games/engines/prism-pop').then((m) => m.default),
  'block-nova': () => import('@/games/engines/block-nova').then((m) => m.default),
  'royal-gambit': () => import('@/games/engines/royal-gambit').then((m) => m.default),
  'solitaire-luxe': () => import('@/games/engines/solitaire-luxe').then((m) => m.default),
  'tokyo-drift': () => import('@/games/engines/tokyo-drift').then((m) => m.default),
  'cyber-striker': () => import('@/games/engines/cyber-striker').then((m) => m.default),
  'iron-vanguard': () => import('@/games/engines/iron-vanguard').then((m) => m.default),
  'blade-blitz': () => import('@/games/engines/blade-blitz').then((m) => m.default),
  'neon-snake': () => import('@/games/engines/neon-snake').then((m) => m.default),
  'quantum-fall': () => import('@/games/engines/quantum-fall').then((m) => m.default),
  'volt-hopper': () => import('@/games/engines/volt-hopper').then((m) => m.default),
  'mine-sweep': () => import('@/games/engines/mine-sweep').then((m) => m.default),
  'paddle-clash': () => import('@/games/engines/paddle-clash').then((m) => m.default),
  'neon-runner': () => import('@/games/engines/neon-runner').then((m) => m.default),
  'mole-mayhem': () => import('@/games/engines/mole-mayhem').then((m) => m.default),
  'beat-drop': () => import('@/games/engines/beat-drop').then((m) => m.default),
  'labyrinth-escape': () => import('@/games/engines/labyrinth-escape').then((m) => m.default),
  'sky-stack': () => import('@/games/engines/sky-stack').then((m) => m.default),
  'coral-drift': () => import('@/games/engines/coral-drift').then((m) => m.default),
  'glyph-forge': () => import('@/games/engines/glyph-forge').then((m) => m.default),
  'turbo-rally': () => import('@/games/engines/turbo-rally').then((m) => m.default),
  'orb-defense': () => import('@/games/engines/orb-defense').then((m) => m.default),
  'chess-tactics': () => import('@/games/engines/chess-tactics').then((m) => m.default),
  'ice-break': () => import('@/games/engines/ice-break').then((m) => m.default),
  'rally-points': () => import('@/games/engines/rally-points').then((m) => m.default),
  'zombie-block': () => import('@/games/engines/zombie-block').then((m) => m.default),
  'dots-link': () => import('@/games/engines/dots-link').then((m) => m.default),
  'astro-miner': () => import('@/games/engines/astro-miner').then((m) => m.default),
  'fruit-slicer': () => import('@/games/engines/fruit-slicer').then((m) => m.default),
  'tower-king': () => import('@/games/engines/tower-king').then((m) => m.default),
  'hex-bonds': () => import('@/games/engines/hex-bonds').then((m) => m.default),
  'phantom-heist': () => import('@/games/engines/phantom-heist').then((m) => m.default),
  'cookie-click': () => import('@/games/engines/cookie-click').then((m) => m.default),
  'laser-grid': () => import('@/games/engines/laser-grid').then((m) => m.default),
  'kart-rush': () => import('@/games/engines/kart-rush').then((m) => m.default),
  'space-farm': () => import('@/games/engines/space-farm').then((m) => m.default),
  'neon-mines': () => import('@/games/engines/neon-mines').then((m) => m.default),
  'boss-rush-arena': () => import('@/games/engines/boss-rush-arena').then((m) => m.default),
  'deep-dive': () => import('@/games/engines/deep-dive').then((m) => m.default),
  'memory-flux': () => import('@/games/engines/memory-flux').then((m) => m.default),
  'siege-archer': () => import('@/games/engines/siege-archer').then((m) => m.default),
  'snake-pit': () => import('@/games/engines/snake-pit').then((m) => m.default),
  'star-lanes': () => import('@/games/engines/star-lanes').then((m) => m.default),
  'cargo-drop': () => import('@/games/engines/cargo-drop').then((m) => m.default),
  'ninja-wall': () => import('@/games/engines/ninja-wall').then((m) => m.default),
  'quiz-blitz': () => import('@/games/engines/quiz-blitz').then((m) => m.default),
  'pipe-dreams': () => import('@/games/engines/pipe-dreams').then((m) => m.default),
  'meteor-miner': () => import('@/games/engines/meteor-miner').then((m) => m.default),
  'word-forge': () => import('@/games/engines/word-forge').then((m) => m.default),
  'sky-courier': () => import('@/games/engines/sky-courier').then((m) => m.default),
  'stack-king': () => import('@/games/engines/stack-king').then((m) => m.default),
  'bubble-raid': () => import('@/games/engines/bubble-raid').then((m) => m.default),
  'orb-weaver': () => import('@/games/engines/orb-weaver').then((m) => m.default),
  'void-runner-3d': () => import('@/games/engines/void-runner-3d').then((m) => m.default),
  'asteroid-drift-3d': () => import('@/games/engines/asteroid-drift-3d').then((m) => m.default),
  'tower-blocks-3d': () => import('@/games/engines/tower-blocks-3d').then((m) => m.default),
  'rune-collect': () => import('@/games/engines/rune-collect').then((m) => m.default),
  'tap-titan': () => import('@/games/engines/tap-titan').then((m) => m.default),
  'hex-path': () => import('@/games/engines/hex-path').then((m) => m.default),
  'blaster-bay': () => import('@/games/engines/blaster-bay').then((m) => m.default),
  'fruit-fall': () => import('@/games/engines/fruit-fall').then((m) => m.default),
  'sky-stack-deluxe': () => import('@/games/engines/sky-stack-deluxe').then((m) => m.default),
  'circuit-logic': () => import('@/games/engines/circuit-logic').then((m) => m.default),
  'pirate-plunder': () => import('@/games/engines/pirate-plunder').then((m) => m.default),
  'maze-munch': () => import('@/games/engines/maze-munch').then((m) => m.default),
  'rocket-ride': () => import('@/games/engines/rocket-ride').then((m) => m.default),
  'lantern-light': () => import('@/games/engines/lantern-light').then((m) => m.default),
  'dune-drifter': () => import('@/games/engines/dune-drifter').then((m) => m.default),
  'slot-royale': () => import('@/games/engines/slot-royale').then((m) => m.default),
  'hex-blast': () => import('@/games/engines/hex-blast').then((m) => m.default),
  'avalanche-ace': () => import('@/games/engines/avalanche-ace').then((m) => m.default),
  'prism-plumber': () => import('@/games/engines/prism-plumber').then((m) => m.default),
  'cloud-hopper': () => import('@/games/engines/cloud-hopper').then((m) => m.default),
  'robo-rescue': () => import('@/games/engines/robo-rescue').then((m) => m.default),
  'candy-cascade': () => import('@/games/engines/candy-cascade').then((m) => m.default),
  'sub-siege': () => import('@/games/engines/sub-siege').then((m) => m.default),
  'neon-racer': () => import('@/games/engines/neon-racer').then((m) => m.default),
  'idol-island': () => import('@/games/engines/idol-island').then((m) => m.default),
  'frost-frenzy': () => import('@/games/engines/frost-frenzy').then((m) => m.default),
  'orbit-ops': () => import('@/games/engines/orbit-ops').then((m) => m.default),
  'dungeon-dash': () => import('@/games/engines/dungeon-dash').then((m) => m.default),
  'brick-breaker': () => import('@/games/engines/brick-breaker').then((m) => m.default),
  'star-caster': () => import('@/games/engines/star-caster').then((m) => m.default),
  'bloom-battle': () => import('@/games/engines/bloom-battle').then((m) => m.default),
  'word-wright': () => import('@/games/engines/word-wright').then((m) => m.default),
  'megalodon': () => import('@/games/engines/megalodon').then((m) => m.default),
  'rail-runner': () => import('@/games/engines/rail-runner').then((m) => m.default),
  'tap-temple': () => import('@/games/engines/tap-temple').then((m) => m.default),
  'lava-leap': () => import('@/games/engines/lava-leap').then((m) => m.default),
  'space-trader': () => import('@/games/engines/space-trader').then((m) => m.default),
  'pinball-punk': () => import('@/games/engines/pinball-punk').then((m) => m.default),
  'echo-cave': () => import('@/games/engines/echo-cave').then((m) => m.default),
  'sky-salvage': () => import('@/games/engines/sky-salvage').then((m) => m.default),
  'cipher-shock': () => import('@/games/engines/cipher-shock').then((m) => m.default),
  'koi-pond': () => import('@/games/engines/koi-pond').then((m) => m.default),
  'metro-merge': () => import('@/games/engines/metro-merge').then((m) => m.default),
};

type Labels = { score: string; restart: string; pause: string; fullscreen: string; game_over: string; loading: string; failed: string; controls: string; sound: string; ach_unlocked?: string; lang?: string };

export default function GameCanvas({ engineKey, slug, instructions, labels, touch, signedIn = false }: {
  engineKey: string; slug: string; instructions: string; labels: Labels; touch: boolean; signedIn?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<EngineHandle | null>(null);
  const [score, setScore] = useState(0);
  const [ended, setEnded] = useState(false);
  const [paused, setPaused] = useState(false);
  const [canPause, setCanPause] = useState(false);
  const [muted, setMuted] = useState(audio.isMuted());
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [ach, setAch] = useState<{ key: string; icon: string; name: string; name_ar: string }[] | null>(null);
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
            setScore(s);
            setEnded(true);
            if (!signedIn) return;
            const durationSec = Math.max(1, Math.round((Date.now() - startedAt.current) / 1000));
            fetch('/api/play-sessions', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ slug, score: s, durationSec })
            }).then((r) => r.json().catch(() => null)).then((j) => {
              const list = Array.isArray(j?.awarded) ? j.awarded : [];
              if (list.length) {
                setAch(list);
                window.setTimeout(() => setAch(null), 5000);
              }
            }).catch(() => undefined);
          }
        });
        setCanPause(!!handleRef.current?.pause);
        setState('ready');
      } catch (err) {
        console.error('[engine-load]', err);
        if (!stopped) setState('error');
      }
    })();
    return () => { stopped = true; handleRef.current?.stop(); handleRef.current = null; };
  }, [engineKey, slug]);

  const restart = () => {
    if (paused) handleRef.current?.pause?.();
    setEnded(false); setScore(0); setPaused(false); startedAt.current = Date.now();
    handleRef.current?.restart();
  };

  return (
    <div className="panel glow p-3 md:p-4">
      {ach && (
        <div data-testid="ach-toast" className="absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-xl border px-4 py-2 text-sm font-bold shadow-lg"
          style={{ background: 'linear-gradient(90deg,#0f2b33,#241b3f)', borderColor: '#22d3ee', color: '#e8ecff' }}>
          {labels.ach_unlocked ?? 'Achievement unlocked!'}
          {ach.map((a) => <span key={a.key} className="ml-2">{a.icon} {(labels as Record<string, string>).lang === 'ar' && a.name_ar ? a.name_ar : a.name}</span>)}
        </div>
      )}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold" style={{ fontSize: 15 }}>{labels.score}: <span data-testid="live-score">{score}</span></p>
        <div className="flex gap-2">
          <button className="btn small green" onClick={restart}>{labels.restart}</button>
          <button className="btn ghost small" disabled={!canPause} aria-pressed={paused} onClick={() => { handleRef.current?.pause?.(); setPaused((p) => !p); }}>
            {paused ? '▶' : '❚❚'} {labels.pause}
          </button>
          <button className="btn ghost small" aria-pressed={muted} aria-label={labels.sound} onClick={() => setMuted(audio.toggle())}>
            {muted ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z" /><path d="m22 9-6 6M16 9l6 6" /></svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></svg>
            )}
          </button>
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
              onPointerCancel={() => handleRef.current?.input?.(a, false)}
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
