/* Shared FX kit for GameVerse Originals: procedural audio, particles, glow helpers,
   guest best-score storage and the studio credit line. All art/sound is original code. */

export const CREDIT = '© GameVerse Studio — Ahmed Becetti';

let actx: AudioContext | null = null;
let muted = false;

export const audio = {
  unlock() {
    try {
      if (!actx) actx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      if (actx.state === 'suspended') void actx.resume();
    } catch { /* audio unsupported — game stays fully playable silent */ }
  },
  beep(freq = 440, dur = 0.08, type: OscillatorType = 'square', gain = 0.04, slideTo = 0) {
    if (muted || !actx) return;
    try {
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, actx.currentTime);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), actx.currentTime + dur);
      g.gain.setValueAtTime(gain, actx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
      o.connect(g).connect(actx.destination);
      o.start();
      o.stop(actx.currentTime + dur + 0.02);
    } catch { /* ignore */ }
  },
  chord(freqs: number[], dur = 0.18, type: OscillatorType = 'triangle', gain = 0.035) {
    freqs.forEach((f, i) => window.setTimeout(() => audio.beep(f, dur, type, gain), i * 60));
  },
  isMuted: () => muted,
  toggle(): boolean { muted = !muted; return muted; }
};

export const bestScore = {
  get(key: string): number {
    try { return Number(window.localStorage.getItem(`gv-best-${key}`) ?? 0) || 0; } catch { return 0; }
  },
  submit(key: string, value: number): boolean {
    try {
      if (value > bestScore.get(key)) { window.localStorage.setItem(`gv-best-${key}`, String(value)); return true; }
    } catch { /* private mode */ }
    return false;
  }
};

export function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function glowText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, blur = 18, align: CanvasTextAlign = 'center') {
  ctx.save();
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function plainText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', weight = 600) {
  ctx.save();
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; grav: number };

export class Particles {
  list: Particle[] = [];
  burst(x: number, y: number, n: number, colors: string[], speed = 180, grav = 300, size = 3) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.85);
      this.list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 0.4 + Math.random() * 0.5, size: size * (0.6 + Math.random()), color: colors[(Math.random() * colors.length) | 0], grav });
    }
    if (this.list.length > 420) this.list.splice(0, this.list.length - 420);
  }
  update(dt: number) {
    for (const p of this.list) { p.life += dt; p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.list = this.list.filter((p) => p.life < p.max);
  }
  draw(ctx: CanvasRenderingContext2D) {
    for (const p of this.list) {
      const t = 1 - p.life / p.max;
      ctx.globalAlpha = t;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * t, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

/* Deterministic pseudo-random for stable scenery (no flicker between frames). */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function starField(seed: number, count: number, w: number, h: number) {
  const rnd = seeded(seed);
  return Array.from({ length: count }, () => ({ x: rnd() * w, y: rnd() * h, r: 0.4 + rnd() * 1.4, tw: rnd() * Math.PI * 2 }));
}

export function drawStars(ctx: CanvasRenderingContext2D, stars: { x: number; y: number; r: number; tw: number }[], time: number, alpha = 0.8) {
  ctx.save();
  for (const s of stars) {
    ctx.globalAlpha = alpha * (0.45 + 0.55 * Math.abs(Math.sin(time * 1.4 + s.tw)));
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function overlayPanel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,10,24,.82)';
  rr(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(168,85,247,.55)';
  ctx.lineWidth = 1.5;
  ctx.shadowColor = 'rgba(168,85,247,.5)';
  ctx.shadowBlur = 22;
  rr(ctx, x, y, w, h, 18);
  ctx.stroke();
  ctx.restore();
}
