import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Deep Dive — original GameVerse Studio submarine runner.
   Steer a sub through cave gates, collect research canisters, avoid mines.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Gate = { x: number; gapY: number; gap: number; scored: boolean };
type Canister = { x: number; y: number; got: boolean };
type Mine = { x: number; y: number; phase: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let y = H / 2, vy = 0, score = 0, best = bestScore.get('deep-dive');
    let elapsed = 0, spawnT = 1, canT = 1.4, mineT = 2.8;
    let paused = false, ended = false, combo = 0, comboT = 0, hull = 3;
    let gates: Gate[] = [];
    let cans: Canister[] = [];
    let mines: Mine[] = [];
    let bubbles: { x: number; y: number; r: number }[] = [];
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const X = 170;
    const BUOY = -280;
    const SINK = 360;

    for (let i = 0; i < 30; i++)
      bubbles.push({ x: Math.random() * W, y: Math.random() * H, r: 2 + Math.random() * 4 });

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 30;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 140) particles.splice(0, particles.length - 140);
    };

    const thrust = (up: boolean) => {
      if (paused || ended) return;
      audio.unlock();
      vy = up ? BUOY : SINK * 0.35;
      audio.beep(up ? 480 : 320, 0.06, 'sine', 0.035, up ? 640 : 240);
    };

    const reset = () => {
      y = H / 2; vy = 0; score = 0; elapsed = 0;
      spawnT = 0.9; canT = 1.5; mineT = 3;
      paused = false; ended = false; combo = 0; comboT = 0; hull = 3;
      gates = []; cans = []; mines = []; particles = [];
      hooks.onScore(0);
    };

    const damage = () => {
      hull--;
      combo = 0;
      shakeHit();
      if (hull <= 0) {
        ended = true;
        audio.chord([320, 240, 150], 0.22, 'sawtooth', 0.05);
        burst(X, y, '#f43f5e', 26);
        if (score > best) { best = score; bestScore.submit('deep-dive', score); }
        hooks.onEnd(score);
      } else {
        audio.beep(180, 0.12, 'square', 0.05, 90);
        vy = -160;
      }
    };

    function shakeHit() {
      burst(X, y, '#22d3ee', 14);
    }

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') { thrust(true); e.preventDefault?.(); }
      if (e.key === 'ArrowDown' || e.key === 's') thrust(false);
    };
    const pointer = (e: PointerEvent) => {
      if (e.type === 'pointerdown' && ended) { reset(); return; }
      thrust(true);
    };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', pointer);

    const loop = rafLoop((dt) => {
      if (!paused && !ended) {
        elapsed += dt;
        comboT -= dt;
        if (comboT <= 0) combo = 0;
        const speed = 170 + Math.min(elapsed * 1.3, 120);

        vy += 520 * dt; // gravity
        y += vy * dt;
        if (y < 20) { y = 20; vy = Math.max(vy, 0); }
        if (y > H - 20) { y = H - 20; vy = Math.min(vy, 0); }

        spawnT -= dt;
        if (spawnT <= 0) {
          const gap = 175 - Math.min(50, elapsed);
          const gapY = 80 + Math.random() * (H - 160 - gap);
          gates.push({ x: W + 40, gapY, gap, scored: false });
          spawnT = Math.max(1.0, 1.55 - elapsed * 0.005);
        }
        canT -= dt;
        if (canT <= 0) {
          cans.push({ x: W + 30, y: 70 + Math.random() * (H - 140), got: false });
          canT = 1.4 + Math.random() * 1.2;
        }
        mineT -= dt;
        if (mineT <= 0 && elapsed > 6) {
          mines.push({ x: W + 40, y: 60 + Math.random() * (H - 120), phase: Math.random() * 6 });
          mineT = 2.4 + Math.random() * 1.6;
        }

        for (const g of gates) g.x -= speed * dt;
        for (const c of cans) c.x -= speed * dt;
        for (const m of mines) { m.x -= speed * 0.9 * dt; m.phase += dt * 3; }
        gates = gates.filter((g) => g.x > -80);
        cans = cans.filter((c) => c.x > -30);
        mines = mines.filter((m) => m.x > -40);

        for (const b of bubbles) {
          b.y -= 18 * dt;
          if (b.y < -8) { b.y = H + 8; b.x = Math.random() * W; }
        }

        for (const g of gates) {
          if (!g.scored && g.x + 56 < X) {
            g.scored = true;
            combo++;
            comboT = 2.5;
            score += 12 + Math.min(40, combo * 3);
            audio.beep(540 + Math.min(combo, 12) * 25, 0.06, 'triangle', 0.04);
            hooks.onScore(score);
          }
          const inX = X + 22 > g.x && X - 22 < g.x + 56;
          if (inX && (y - 14 < g.gapY || y + 14 > g.gapY + g.gap)) damage();
        }
        for (const c of cans) {
          if (c.got) continue;
          const dx = c.x - X, dy = c.y - y;
          if (dx * dx + dy * dy < 30 * 30) {
            c.got = true;
            combo++;
            comboT = 2.5;
            score += 8 + Math.min(20, combo * 2);
            audio.beep(760 + Math.min(combo * 16, 200), 0.05, 'sine', 0.04);
            burst(c.x, c.y, '#fde047', 10);
            hooks.onScore(score);
          }
        }
        for (const m of mines) {
          const my = m.y + Math.sin(m.phase) * 14;
          const dx = m.x - X, dy = my - y;
          if (dx * dx + dy * dy < 34 * 34) {
            m.x = -999;
            damage();
          }
        }

        score += Math.floor(speed * dt * 0.03);
        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
      }

      if (rich) {
        ctx.save();
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#021018');
        bg.addColorStop(0.5, '#042038');
        bg.addColorStop(1, '#061020');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        ctx.fillStyle = 'rgba(34,211,238,.04)';
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.moveTo(100 + i * 170, 0);
          ctx.lineTo(150 + i * 170, 0);
          ctx.lineTo(230 + i * 170, H);
          ctx.lineTo(70 + i * 170, H);
          ctx.closePath();
          ctx.fill();
        }

        for (const b of bubbles) {
          ctx.strokeStyle = 'rgba(148,163,184,.3)';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
        }

        for (const g of gates) {
          ctx.fillStyle = '#475569';
          ctx.shadowColor = '#64748b';
          ctx.shadowBlur = 8;
          ctx.fillRect(g.x, -10, 56, g.gapY + 10);
          ctx.fillRect(g.x, g.gapY + g.gap, 56, H - g.gapY - g.gap);
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(g.x, g.gapY - 8, 56, 8);
          ctx.fillRect(g.x, g.gapY + g.gap, 56, 8);
        }

        for (const c of cans) {
          if (c.got) continue;
          ctx.fillStyle = '#fde047';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(c.x - 10, c.y - 14, 20, 28, 4) : ctx.rect(c.x - 10, c.y - 14, 20, 28);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(c.x - 6, c.y - 8, 12, 4);
          ctx.fillRect(c.x - 6, c.y, 12, 4);
        }

        for (const m of mines) {
          const my = m.y + Math.sin(m.phase) * 14;
          ctx.fillStyle = '#f43f5e';
          ctx.shadowColor = '#f43f5e';
          ctx.shadowBlur = 14;
          ctx.beginPath(); ctx.arc(m.x, my, 14, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 2;
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + m.phase;
            ctx.beginPath();
            ctx.moveTo(m.x, my);
            ctx.lineTo(m.x + Math.cos(a) * 22, my + Math.sin(a) * 22);
            ctx.stroke();
          }
          ctx.fillStyle = '#fde047';
          ctx.beginPath(); ctx.arc(m.x, my, 4, 0, Math.PI * 2); ctx.fill();
        }

        // sub
        ctx.save();
        ctx.translate(X, y);
        const tilt = Math.max(-0.4, Math.min(0.5, vy / 500));
        ctx.rotate(tilt);
        ctx.fillStyle = '#f59e0b';
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.ellipse(0, 0, 26, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath(); ctx.arc(8, -3, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(-26, 0, 6, 0, Math.PI * 2); ctx.fill();
        // prop wash
        ctx.fillStyle = 'rgba(34,211,238,.5)';
        ctx.beginPath();
        ctx.moveTo(-30, -4);
        ctx.lineTo(-44 - Math.random() * 6, 0);
        ctx.lineTo(-30, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 30);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText(`BEST ${best}`, W / 2, 28);
        ctx.textAlign = 'right';
        ctx.fillStyle = hull <= 1 ? '#f43f5e' : '#22d3ee';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText('▮'.repeat(Math.max(0, hull)), W - 18, 30);
        if (combo > 1) {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#fde047';
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.fillText(`x${combo}`, 150, 30);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#042038';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Hull: ${hull}`, 20, 30);
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath(); ctx.ellipse(X, y, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
      }

      if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(ended ? `Sub Lost — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Tap or press Space / Restart to dive again' : 'Press P or Pause to resume', W / 2, H / 2 + 26);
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
        if (down && action === 'jump') thrust(true);
        if (down && action === 'right') thrust(false);
      }
    };
  }
};
export default engine;
