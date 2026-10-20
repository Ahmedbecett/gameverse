export type EngineHooks = { onScore: (score: number) => void; onEnd: (score: number) => void };
export type EngineHandle = {
  restart: () => void;
  stop: () => void;
  pause?: () => void;
  input?: (action: 'left' | 'right' | 'jump', down: boolean) => void;
};
export type EngineModule = { start: (canvas: HTMLCanvasElement, hooks: EngineHooks) => EngineHandle };

export const W = 800;
export const H = 450;

export function setupCanvas(canvas: HTMLCanvasElement) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(dpr, dpr);
  return ctx;
}

export function rafLoop(fn: (dt: number) => void): { stop: () => void } {
  let id = 0;
  let last = performance.now();
  let alive = true;
  const tick = (now: number) => {
    if (!alive) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    fn(dt);
    id = requestAnimationFrame(tick);
  };
  id = requestAnimationFrame(tick);
  return { stop: () => { alive = false; cancelAnimationFrame(id); } };
}
