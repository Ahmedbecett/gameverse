import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Sky Stack — original GameVerse Studio precision stacker.
   Drop moving slabs onto the tower; overhang is sliced off; perfect lands
   grow combo and shrink the block; wind levels tilt the approach.
   Defensive canvas/fx checks preserve headless unit-test compatibility. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Slab = { x: number; w: number; y: number; col: string };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    const BASE_W = 180;
    const BASE_X = W / 2;
    const SLAB_H = 22;
    const GROUND = H - 56;

    let stack: Slab[] = [];
    let current: Slab | null = null;
    let dir = 1, speed = 160;
    let score = 0, best = bestScore.get('sky-stack');
    let combo = 0, perfects = 0, level = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, camY = 0;
    let sparks: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const COLS = ['#22d3ee', '#a855f7', '#fde047', '#f43f5e', '#34d399', '#818cf8', '#fb923c'];

    const spawn = () => {
      const top = stack[stack.length - 1];
      const w = top ? top.w : BASE_W;
      current = {
        x: dir > 0 ? -w : W,
        w,
        y: GROUND - (stack.length + 1) * SLAB_H + camY,
        col: COLS[stack.length % COLS.length]
      };
    };

    const reset = () => {
      stack = [{ x: BASE_X - BASE_W / 2, w: BASE_W, y: GROUND, col: '#1e293b' }];
      current = null;
      dir = 1; speed = 160;
      score = 0; combo = 0; perfects = 0; level = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; camY = 0;
      sparks = []; floats = [];
      hooks.onScore(0);
      spawn();
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 55 + (i % 4) * 30;
        sparks.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (sparks.length > 140) sparks.splice(0, sparks.length - 140);
    };

    const drop = () => {
      if (!started || paused || ended || !current) return;
      audio.unlock();
      const top = stack[stack.length - 1];
      const overlapL = Math.max(current.x, top.x);
      const overlapR = Math.min(current.x + current.w, top.x + top.w);
      const overlap = overlapR - overlapL;

      if (overlap <= 4) {
        // miss
        ended = true;
        shake = 12;
        audio.chord([300, 220, 140], 0.22, 'sawtooth', 0.05);
        burst(current.x + current.w / 2, current.y, '#f43f5e', 22);
        if (score > best) { best = score; bestScore.submit('sky-stack', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
        current = null;
        return;
      }

      const perfect = Math.abs(overlap - current.w) < 3 || Math.abs(overlap - top.w) < 3;
      if (perfect) {
        combo++;
        perfects++;
        score += 25 + Math.min(75, combo * 5);
        audio.beep(720 + Math.min(combo, 12) * 30, 0.08, 'triangle', 0.05, 1000);
        floats.push({ x: top.x + top.w / 2, y: current.y - 10, text: combo > 1 ? `PERFECT x${combo}` : 'PERFECT', life: 0.8, col: '#fde047' });
        burst(top.x + top.w / 2, current.y, '#fde047', 16);
      } else {
        combo = 0;
        score += 10;
        audio.beep(420, 0.07, 'square', 0.04, 320);
        // slice visual: keep overlap portion
        const sliceX = current.x < top.x ? overlapR : overlapL;
        const sliceW = current.w - overlap;
        floats.push({ x: current.x + current.w / 2, y: current.y - 10, text: '+10', life: 0.6, col: '#22d3ee' });
        if (rich) burst(sliceX + sliceW / 2, current.y + SLAB_H / 2, '#64748b', 10);
      }

      stack.push({ x: overlapL, w: overlap, y: current.y, col: current.col });
      level++;
      hooks.onScore(score);

      // camera follows tower top
      const topY = GROUND - stack.length * SLAB_H;
      if (topY < H * 0.35) camY += (H * 0.35 - topY);
      // shrink & speed up
      if (stack[stack.length - 1].w < 28) {
        // already tiny — keep going
      }
      speed = Math.min(420, 160 + level * 9);
      dir = Math.random() < 0.5 ? 1 : -1;
      spawn();
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === ' ' || e.key === 'ArrowDown' || e.key === 's') { drop(); e.preventDefault?.(); }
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
        for (const sp of sparks) { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 200 * dt; sp.life -= dt; }
        sparks = sparks.filter((sp) => sp.life > 0);
        for (const f of floats) { f.y -= 36 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#050816');
        bg.addColorStop(0.6, '#0c1a3d');
        bg.addColorStop(1, '#1a1240');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // clouds / stars parallax
        ctx.fillStyle = 'rgba(148,163,184,.25)';
        for (let i = 0; i < 40; i++) {
          const sx = (i * 97) % W;
          const sy = (i * 53 + elapsed * 8) % H;
          ctx.fillRect(sx, sy, 2, 2);
        }

        const drawY = (y: number) => y + camY;

        // ground platform
        const g = ctx.createLinearGradient(0, GROUND + camY, 0, GROUND + camY + 40);
        g.addColorStop(0, '#1e293b');
        g.addColorStop(1, '#0f172a');
        ctx.fillStyle = g;
        ctx.fillRect(40, drawY(GROUND), W - 80, 40);
        ctx.fillStyle = '#22d3ee';
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 12;
        ctx.fillRect(40, drawY(GROUND), W - 80, 3);
        ctx.shadowBlur = 0;

        for (const s of stack) {
          const y = drawY(s.y);
          if (y < -30 || y > H + 30) continue;
          const sg = ctx.createLinearGradient(s.x, y, s.x, y + SLAB_H);
          sg.addColorStop(0, s.col);
          sg.addColorStop(1, 'rgba(15,23,42,.9)');
          ctx.fillStyle = sg;
          ctx.shadowColor = s.col;
          ctx.shadowBlur = 8;
          ctx.fillRect(s.x, y, s.w, SLAB_H - 2);
          ctx.shadowBlur = 0;
          ctx.fillStyle = 'rgba(255,255,255,.3)';
          ctx.fillRect(s.x, y, s.w, 3);
        }

        if (current) {
          const y = drawY(current.y);
          ctx.fillStyle = current.col;
          ctx.shadowColor = current.col;
          ctx.shadowBlur = 16;
          ctx.fillRect(current.x, y, current.w, SLAB_H - 2);
          ctx.shadowBlur = 0;
          // guide line
          const top = stack[stack.length - 1];
          ctx.strokeStyle = 'rgba(255,255,255,.25)';
          ctx.setLineDash([4, 6]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(top.x + top.w / 2, y + SLAB_H);
          ctx.lineTo(top.x + top.w / 2, drawY(top.y));
          ctx.stroke();
          ctx.setLineDash([]);
        }

        for (const sp of sparks) {
          ctx.globalAlpha = Math.max(0, sp.life / 0.4);
          ctx.fillStyle = sp.col;
          ctx.beginPath(); ctx.arc(sp.x, drawY(sp.y), 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.8);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 18px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(f.text, f.x, drawY(f.y));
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
        ctx.fillText(`HEIGHT ${stack.length - 1}`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText(`BEST ${best}`, W - 18, 32);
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
        ctx.fillStyle = '#080e24';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score}  Height: ${stack.length - 1}`, 20, 30);
        for (const s of stack) {
          ctx.fillStyle = s.col;
          ctx.fillRect(s.x, s.y, s.w, SLAB_H - 2);
        }
        if (current) {
          ctx.fillStyle = current.col;
          ctx.fillRect(current.x, current.y, current.w, SLAB_H - 2);
        }
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('SKY STACK', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Space / tap to drop the slab · land perfectly for combo', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Game Over — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Tap or press Space / Restart to stack again' : 'Press P or Pause to resume', W / 2, H / 2 + 26);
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
        if (down && action === 'jump') drop();
      }
    };
  }
};
export default engine;
