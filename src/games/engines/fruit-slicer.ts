import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Fruit Slicer — original GameVerse Studio swipe arcade.
   Slice flying fruit on drag paths, avoid bombs, chain multi-slices.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Fruit = {
  x: number; y: number; vx: number; vy: number; r: number;
  kind: 'fruit' | 'bomb'; sliced: boolean; rot: number; col: string; halves?: { x: number; y: number; vx: number; vy: number; rot: number }[];
};

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let fruits: Fruit[] = [];
    let trail: { x: number; y: number; t: number }[] = [];
    let slicing = false;
    let score = 0, best = bestScore.get('fruit-slicer');
    let combo = 0, comboT = 0, lives = 3, wave = 0;
    let spawnT = 1, paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const COLS = ['#f43f5e', '#fde047', '#34d399', '#a855f7', '#fb923c'];

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 60 + (i % 4) * 40;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45, col });
      }
      if (particles.length > 160) particles.splice(0, particles.length - 160);
    };

    const spawn = () => {
      const n = 1 + ((Math.random() * (1 + Math.floor(wave / 2))) | 0);
      for (let i = 0; i < n; i++) {
        const isBomb = Math.random() < 0.15 + Math.min(0.1, wave * 0.01);
        const x = 80 + Math.random() * (W - 160);
        const r = isBomb ? 20 : 22 + Math.random() * 8;
        fruits.push({
          x,
          y: H + 40,
          vx: (Math.random() - 0.5) * 80,
          vy: -(520 + Math.random() * 180 + wave * 12),
          r,
          kind: isBomb ? 'bomb' : 'fruit',
          sliced: false,
          rot: Math.random() * Math.PI * 2,
          col: isBomb ? '#334155' : COLS[(Math.random() * COLS.length) | 0]
        });
      }
    };

    const reset = () => {
      fruits = []; trail = []; slicing = false;
      score = 0; combo = 0; comboT = 0; lives = 3; wave = 0;
      spawnT = 0.8; paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; particles = [];
      hooks.onScore(0);
    };

    const endRun = () => {
      ended = true;
      audio.chord([330, 262, 196], 0.2, 'sawtooth', 0.05);
      if (score > best) { best = score; bestScore.submit('fruit-slicer', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const onPointer = (e: PointerEvent) => {
      audio.unlock();
      if (e.type === 'pointerup' || e.type === 'pointercancel') { slicing = false; return; }
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      slicing = true;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || W);
      const py = ((e.clientY - rect.top) * H) / (rect.height || H);
      trail.push({ x: px, y: py, t: 0.18 });
      if (trail.length > 24) trail.shift();
    };
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') paused = !paused;
    };
    canvas.addEventListener('pointerdown', onPointer);
    canvas.addEventListener('pointermove', onPointer);
    canvas.addEventListener('pointerup', onPointer);
    canvas.addEventListener('pointercancel', onPointer);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        wave = 1 + Math.floor(elapsed / 12);
        if (comboT > 0) { comboT -= dt; if (comboT <= 0) combo = 0; }

        spawnT -= dt;
        if (spawnT <= 0) {
          spawn();
          spawnT = Math.max(0.45, 1.3 - elapsed * 0.012);
        }

        for (const f of fruits) {
          f.vy += 900 * dt;
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          f.rot += dt * 2;
          if (f.halves) for (const h of f.halves) {
            h.vy += 900 * dt;
            h.x += h.vx * dt;
            h.y += h.vy * dt;
            h.rot += dt * 4;
          }
        }

        // slice detection along trail
        if (slicing && trail.length >= 2) {
          const a = trail[trail.length - 2];
          const b = trail[trail.length - 1];
          for (const f of fruits) {
            if (f.sliced) continue;
            // distance from segment to fruit center
            const dx = b.x - a.x, dy = b.y - a.y;
            const len2 = dx * dx + dy * dy || 1;
            let t = ((f.x - a.x) * dx + (f.y - a.y) * dy) / len2;
            t = Math.max(0, Math.min(1, t));
            const px = a.x + dx * t, py = a.y + dy * t;
            const dist = Math.hypot(f.x - px, f.y - py);
            if (dist < f.r + 8) {
              f.sliced = true;
              if (f.kind === 'bomb') {
                lives = 0;
                shake = 14;
                burst(f.x, f.y, '#f43f5e', 30);
                audio.chord([200, 140, 90], 0.2, 'sawtooth', 0.06);
                endRun();
                break;
              }
              combo++;
              comboT = 1.6;
              const pts = 10 + Math.min(40, combo * 5);
              score += pts;
              f.halves = [
                { x: f.x - 6, y: f.y, vx: f.vx - 80, vy: f.vy - 40, rot: 0 },
                { x: f.x + 6, y: f.y, vx: f.vx + 80, vy: f.vy - 40, rot: 0 }
              ];
              burst(f.x, f.y, f.col, 14);
              audio.beep(620 + Math.min(combo, 12) * 40, 0.06, 'triangle', 0.045, 900);
              hooks.onScore(score);
            }
          }
        }

        // missed fruit
        for (const f of fruits) {
          if (f.sliced || f.kind === 'bomb') continue;
          if (f.y > H + 50) {
            f.sliced = true; // mark removed
            lives--;
            combo = 0;
            shake = 6;
            audio.beep(180, 0.1, 'square', 0.04);
            hooks.onScore(score);
            if (lives <= 0) endRun();
          }
        }

        fruits = fruits.filter((f) => !f.sliced || (f.halves && f.halves.some((h) => h.y < H + 80)));
        // drop fully done
        fruits = fruits.filter((f) => {
          if (!f.sliced) return f.y < H + 100;
          return f.halves ? f.halves.some((h) => h.y < H + 80) : false;
        });

        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 240 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const t of trail) t.t -= dt;
        trail = trail.filter((t) => t.t > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#1a0a14');
        bg.addColorStop(1, '#0f1428');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (const f of fruits) {
          if (f.halves) {
            for (const h of f.halves) {
              ctx.save();
              ctx.translate(h.x, h.y);
              ctx.rotate(h.rot);
              ctx.fillStyle = f.col;
              ctx.beginPath(); ctx.arc(0, 0, f.r, 0, Math.PI); ctx.fill();
              ctx.fillStyle = 'rgba(255,255,255,.3)';
              ctx.beginPath(); ctx.arc(-4, -4, f.r * 0.3, 0, Math.PI * 2); ctx.fill();
              ctx.restore();
            }
            continue;
          }
          if (f.sliced) continue;
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot);
          if (f.kind === 'bomb') {
            ctx.fillStyle = '#1e293b';
            ctx.shadowColor = '#f43f5e';
            ctx.shadowBlur = 12;
            ctx.beginPath(); ctx.arc(0, 0, f.r, 0, Math.PI * 2); ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(0, -f.r); ctx.lineTo(6, -f.r - 12); ctx.stroke();
            ctx.fillStyle = '#fde047';
            ctx.beginPath(); ctx.arc(7, -f.r - 14, 4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#f43f5e';
            ctx.font = 'bold 16px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('!', 0, 2);
          } else {
            const g = ctx.createRadialGradient(-6, -6, 3, 0, 0, f.r);
            g.addColorStop(0, 'rgba(255,255,255,.5)');
            g.addColorStop(0.3, f.col);
            g.addColorStop(1, 'rgba(15,23,42,.6)');
            ctx.fillStyle = g;
            ctx.shadowColor = f.col;
            ctx.shadowBlur = 14;
            ctx.beginPath(); ctx.arc(0, 0, f.r, 0, Math.PI * 2); ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = 'rgba(15,23,42,.5)';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(0, -f.r); ctx.quadraticCurveTo(4, 0, 0, f.r); ctx.stroke();
          }
          ctx.restore();
        }

        // blade trail
        if (trail.length > 1) {
          ctx.strokeStyle = 'rgba(255,255,255,.85)';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.shadowColor = '#22d3ee';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          trail.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
          ctx.stroke();
          ctx.shadowBlur = 0;
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.45);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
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
        ctx.fillText(`WAVE ${wave}`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = lives <= 1 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText('❤'.repeat(Math.max(0, lives)), W - 18, 32);
        if (combo > 1) {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#fde047';
          ctx.font = '700 15px system-ui, sans-serif';
          ctx.fillText(`COMBO x${combo}`, 18, 54);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#0f1428';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Lives: ${lives}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('FRUIT SLICER', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Drag across fruit to slice · avoid bombs · 3 misses = game over', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Game Over — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Tap or press Space / Restart to slice again' : 'Press P or Pause to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        canvas.removeEventListener('pointerdown', onPointer);
        canvas.removeEventListener('pointermove', onPointer);
        canvas.removeEventListener('pointerup', onPointer);
        canvas.removeEventListener('pointercancel', onPointer);
        window.removeEventListener('keydown', key);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (down && action === 'jump') { if (!started) started = true; }
      }
    };
  }
};
export default engine;
