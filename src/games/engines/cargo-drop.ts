import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Cargo Drop — original GameVerse Studio physics stacking puzzle.
   Drop crates onto a platform, keep the stack stable, score height & perfect landings.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Crate = { x: number; y: number; w: number; h: number; settled: boolean; tilt: number };
type Particle = { x: number; y: number; vx: number; vy: number; life: number; col: string };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    const GROUND = H - 50;
    const BASE_W = 200;
    const BASE_X = W / 2;

    let crates: Crate[] = [];
    let current: Crate | null = null;
    let dir = 1, speed = 150;
    let score = 0, best = bestScore.get('cargo-drop');
    let combo = 0, perfects = 0, level = 0, drops = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, camY = 0;
    let particles: Particle[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];
    const COLS = ['#f59e0b', '#22d3ee', '#a855f7', '#34d399', '#f43f5e', '#818cf8'];

    const spawn = () => {
      const top = crates.length ? crates[crates.length - 1] : null;
      const w = top ? Math.max(28, top.w - 8 - Math.random() * 6) : BASE_W;
      current = {
        x: dir > 0 ? -w : W,
        w,
        h: 30,
        y: GROUND - (crates.length + 1) * 30 + camY,
        settled: false,
        tilt: 0
      };
    };

    const reset = () => {
      crates = [];
      current = null;
      dir = 1; speed = 150;
      score = 0; combo = 0; perfects = 0; level = 0; drops = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; camY = 0;
      particles = []; floats = [];
      hooks.onScore(0);
      spawn();
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 55 + (i % 4) * 35;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 150) particles.splice(0, particles.length - 150);
    };

    const drop = () => {
      if (!started || paused || ended || !current) return;
      audio.unlock();
      const top = crates.length
        ? crates[crates.length - 1]
        : { x: BASE_X - BASE_W / 2, w: BASE_W, y: GROUND, h: 0 };

      const overlapL = Math.max(current.x, top.x);
      const overlapR = Math.min(current.x + current.w, top.x + top.w);
      const overlap = overlapR - overlapL;

      if (overlap <= 6) {
        ended = true;
        shake = 14;
        audio.chord([300, 220, 140], 0.22, 'sawtooth', 0.05);
        burst(current.x + current.w / 2, current.y, '#f43f5e', 24);
        if (score > best) { best = score; bestScore.submit('cargo-drop', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
        current = null;
        return;
      }

      const centerDelta = Math.abs((current.x + current.w / 2) - (overlapL + overlapR) / 2);
      const perfect = centerDelta < 4;

      crates.push({
        x: overlapL,
        w: overlap,
        y: top.y - 30,
        h: 30,
        settled: true,
        tilt: 0
      });
      drops++;
      level = crates.length;

      if (perfect) {
        combo++;
        perfects++;
        score += 30 + Math.min(90, combo * 8);
        audio.beep(720 + Math.min(combo, 12) * 30, 0.08, 'triangle', 0.05, 1000);
        floats.push({ x: overlapL + overlap / 2, y: top.y - 40, text: combo > 1 ? `PERFECT x${combo}` : 'PERFECT', life: 0.8, col: '#fde047' });
        burst(overlapL + overlap / 2, top.y - 15, '#fde047', 16);
      } else {
        combo = 0;
        score += 10;
        audio.beep(420, 0.07, 'square', 0.04, 320);
        floats.push({ x: overlapL + overlap / 2, y: top.y - 40, text: '+10', life: 0.6, col: '#22d3ee' });
        if (rich) burst(overlapL + overlap / 2, top.y - 15, '#94a3b8', 8);
      }
      hooks.onScore(score);

      const topY = GROUND - crates.length * 30;
      if (topY < H * 0.35) camY += (H * 0.35 - topY);

      speed = Math.min(420, 150 + level * 10);
      dir = Math.random() < 0.5 ? 1 : -1;
      spawn();
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === ' ' || e.key === 'ArrowDown') { drop(); e.preventDefault?.(); }
    };
    const pointer = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      drop();
    };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', pointer);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started && current) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        current.x += dir * speed * dt;
        if (current.x > W) { current.x = W; dir = -1; }
        if (current.x + current.w < 0) { current.x = -current.w; dir = 1; }
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 200 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 36 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0a0f1e');
        bg.addColorStop(0.7, '#152038');
        bg.addColorStop(1, '#1a2a1a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // city silhouette
        ctx.fillStyle = 'rgba(56,189,248,.08)';
        for (let i = 0; i < 10; i++) {
          const bx = i * 90;
          const bh = 50 + ((i * 37) % 70);
          ctx.fillRect(bx, GROUND - bh - 20, 60, bh);
        }

        // dock platform
        const pg = ctx.createLinearGradient(0, GROUND + camY, 0, H);
        pg.addColorStop(0, '#475569');
        pg.addColorStop(1, '#1e293b');
        ctx.fillStyle = pg;
        ctx.fillRect(BASE_X - BASE_W / 2 - 30, GROUND + camY, BASE_W + 60, 40);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(BASE_X - BASE_W / 2, GROUND + camY, BASE_W, 8);

        for (const c of crates) {
          const y = c.y + camY;
          if (y < -40 || y > H + 40) continue;
          const g = ctx.createLinearGradient(c.x, y, c.x, y + c.h);
          g.addColorStop(0, COLS[crates.indexOf(c) % COLS.length]);
          g.addColorStop(1, 'rgba(15,23,42,.7)');
          ctx.fillStyle = g;
          ctx.shadowColor = COLS[crates.indexOf(c) % COLS.length];
          ctx.shadowBlur = 8;
          ctx.fillRect(c.x, y, c.w, c.h - 2);
          ctx.shadowBlur = 0;
          ctx.strokeStyle = 'rgba(15,23,42,.6)';
          ctx.strokeRect(c.x + 1, y + 1, c.w - 2, c.h - 4);
          // strapping
          ctx.strokeStyle = 'rgba(226,232,240,.35)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(c.x + c.w / 2, y);
          ctx.lineTo(c.x + c.w / 2, y + c.h - 2);
          ctx.stroke();
        }

        if (current) {
          const y = current.y + camY;
          ctx.fillStyle = COLS[crates.length % COLS.length];
          ctx.shadowColor = COLS[crates.length % COLS.length];
          ctx.shadowBlur = 16;
          ctx.fillRect(current.x, y, current.w, current.h - 2);
          ctx.shadowBlur = 0;
          // guide
          const top = crates.length
            ? crates[crates.length - 1]
            : { x: BASE_X - BASE_W / 2, w: BASE_W };
          ctx.strokeStyle = 'rgba(255,255,255,.3)';
          ctx.setLineDash([4, 6]);
          ctx.beginPath();
          ctx.moveTo(current.x + current.w / 2, y + current.h);
          ctx.lineTo(top.x + top.w / 2, y + current.h + 40);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.8);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 18px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(f.text, f.x, f.y + camY);
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 14px system-ui, sans-serif';
        ctx.fillText(`HEIGHT ${crates.length}`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText(`BEST ${best}`, W - 18, 32);
        if (combo > 1) {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#fde047';
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.fillText(`COMBO x${combo}`, 18, 54);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#152038';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Height: ${crates.length}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('CARGO DROP', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Space / tap to drop the crate · land centered for perfect combo', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Cargo Lost — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${perfects} perfects · Space / Restart` : 'Press P or Pause to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', key);
        canvas.removeEventListener('pointerdown', pointer);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (down && action === 'jump') { if (!started) started = true; else drop(); }
      }
    };
  }
};
export default engine;
