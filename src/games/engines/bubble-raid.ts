import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Bubble Raid — original GameVerse Studio bubble-popping arcade.
   Pop clusters of three or more matching bubbles before time runs out.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

const COLS = 10;
const ROWS = 8;
const R = 26;
const COL_COLORS = ['#22d3ee', '#f43f5e', '#fde047', '#34d399', '#a855f7'];

type Bubble = { x: number; y: number; c: number; alive: boolean };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let grid: (number | null)[][] = [];
    let score = 0, best = bestScore.get('bubble-raid');
    let timeLeft = 60, combo = 0, pops = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const OX = (W - COLS * R * 2) / 2 + R;
    const OY = 80 + R;

    const at = (c: number, r: number) => {
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
      return grid[r][c];
    };

    const neighbors = (c: number, r: number): [number, number][] =>
      [[c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]].filter(
        ([cc, rr]) => cc >= 0 && cc < COLS && rr >= 0 && rr < ROWS
      ) as [number, number][];

    const refill = () => {
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++)
          if (grid[r][c] === null) grid[r][c] = (Math.random() * COL_COLORS.length) | 0;
    };

    const reset = () => {
      grid = Array.from({ length: ROWS }, () =>
        Array.from({ length: COLS }, () => (Math.random() * COL_COLORS.length) | 0));
      score = 0; timeLeft = 60; combo = 0; pops = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0;
      particles = []; floats = [];
      hooks.onScore(0);
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 60 + (i % 4) * 35;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 160) particles.splice(0, particles.length - 160);
    };

    const endRun = () => {
      ended = true;
      score += Math.floor(timeLeft) * 5;
      audio.chord([523, 659, 784], 0.16, 'triangle', 0.05);
      if (score > best) { best = score; bestScore.submit('bubble-raid', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const popAt = (c: number, r: number) => {
      if (!started || paused || ended) return;
      const target = at(c, r);
      if (target === null) return;
      // flood fill same color
      const seen = new Set<string>();
      const stack: [number, number][] = [[c, r]];
      const group: [number, number][] = [];
      while (stack.length) {
        const [cc, rr] = stack.pop()!;
        const key = `${cc},${rr}`;
        if (seen.has(key)) continue;
        seen.add(key);
        if (at(cc, rr) !== target) continue;
        group.push([cc, rr]);
        for (const n of neighbors(cc, rr)) stack.push(n);
      }
      if (group.length < 3) {
        // nudge
        audio.beep(240, 0.05, 'sine', 0.03);
        combo = 0;
        floats.push({
          x: OX + c * R * 2, y: OY + r * R * 2,
          text: 'need 3+', life: 0.5, col: '#94a3b8'
        });
        return;
      }
      combo++;
      pops++;
      const pts = group.length * 10 * combo;
      score += pts;
      for (const [gc, gr] of group) {
        grid[gr][gc] = null;
        const bx = OX + gc * R * 2;
        const by = OY + gr * R * 2;
        burst(bx, by, COL_COLORS[target], 8);
      }
      audio.beep(600 + Math.min(combo, 10) * 40, 0.08, 'triangle', 0.05, 900);
      floats.push({
        x: OX + c * R * 2, y: OY + r * R * 2 - 20,
        text: `+${pts}${combo > 1 ? ` x${combo}` : ''}`, life: 0.8, col: '#fde047'
      });
      shake = Math.min(8, group.length);
      timeLeft = Math.min(75, timeLeft + group.length * 0.4);
      hooks.onScore(score);
      if (score > best) best = score;
      // gravity: drop floating? simple: refill empties that have support from above
      // cascade: shift columns down
      for (let cc = 0; cc < COLS; cc++) {
        const colVals: number[] = [];
        for (let rr = 0; rr < ROWS; rr++) if (grid[rr][cc] !== null) colVals.push(grid[rr][cc]!);
        for (let rr = 0; rr < ROWS; rr++) grid[rr][cc] = rr < colVals.length ? colVals[colVals.length - 1 - rr] : null;
        // wait — simpler bottom-align:
      }
      // redo gravity properly: collect bottom-up
      for (let cc = 0; cc < COLS; cc++) {
        const vals: number[] = [];
        for (let rr = ROWS - 1; rr >= 0; rr--) if (grid[rr][cc] !== null) vals.push(grid[rr][cc]!);
        for (let rr = ROWS - 1, i = 0; rr >= 0; rr--, i++) grid[rr][cc] = i < vals.length ? vals[i] : null;
      }
      // refill top empties with fresh bubbles falling in
      let needs = false;
      for (let rr = 0; rr < ROWS; rr++)
        for (let cc = 0; cc < COLS; cc++)
          if (grid[rr][cc] === null) { needs = true; break; }
      if (needs) refill();
    };

    const onPointer = (e: PointerEvent) => {
      if (e.type !== 'pointerdown') return;
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const py = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      const c = Math.round((px - OX) / (R * 2));
      const r = Math.round((py - OY) / (R * 2));
      if (c >= 0 && c < COLS && r >= 0 && r < ROWS) popAt(c, r);
    };
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      // auto-pop first valid cluster of 3+
      if (e.key === ' ' || e.key === 'Enter') {
        for (let rr = 0; rr < ROWS; rr++)
          for (let cc = 0; cc < COLS; cc++) {
            const t = at(cc, rr);
            if (t === null) continue;
            const seen = new Set<string>();
            const stack: [number, number][] = [[cc, rr]];
            let n = 0;
            while (stack.length) {
              const [x, y] = stack.pop()!;
              const k = `${x},${y}`;
              if (seen.has(k)) continue;
              seen.add(k);
              if (at(x, y) !== t) continue;
              n++;
              for (const nb of neighbors(x, y)) stack.push(nb);
            }
            if (n >= 3) { popAt(cc, rr); e.preventDefault?.(); return; }
          }
      }
    };
    canvas.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        timeLeft -= dt;
        if (timeLeft <= 0) {
          timeLeft = 0;
          endRun();
        }
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 36 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#061020');
        bg.addColorStop(1, '#120828');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (let rr = 0; rr < ROWS; rr++)
          for (let cc = 0; cc < COLS; cc++) {
            const v = grid[rr][cc];
            if (v === null) continue;
            const x = OX + cc * R * 2;
            const y = OY + rr * R * 2;
            const col = COL_COLORS[v];
            const g = ctx.createRadialGradient(x - R * 0.35, y - R * 0.35, 4, x, y, R);
            g.addColorStop(0, '#ffffff');
            g.addColorStop(0.25, col);
            g.addColorStop(1, 'rgba(15,23,42,.9)');
            ctx.fillStyle = g;
            ctx.shadowColor = col;
            ctx.shadowBlur = 10;
            ctx.beginPath(); ctx.arc(x, y, R - 3, 0, Math.PI * 2); ctx.fill();
            ctx.shadowBlur = 0;
            // gloss
            ctx.fillStyle = 'rgba(255,255,255,.45)';
            ctx.beginPath();
            ctx.ellipse(x - R * 0.25, y - R * 0.3, R * 0.22, R * 0.14, -0.5, 0, Math.PI * 2);
            ctx.fill();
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
          ctx.fillText(f.text, f.x, f.y);
        }
        ctx.globalAlpha = 1;

        // timer
        ctx.fillStyle = 'rgba(148,163,184,.25)';
        ctx.fillRect(40, 48, W - 80, 12);
        ctx.fillStyle = timeLeft > 15 ? '#22d3ee' : '#f43f5e';
        ctx.fillRect(40, 48, (W - 80) * (timeLeft / 60), 12);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 34);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`${Math.ceil(timeLeft)}s`, W / 2, 34);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#fde047';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`POPS ${pops}`, W - 18, 34);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#120828';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Time: ${Math.ceil(timeLeft)}`, 20, 30);
        for (let rr = 0; rr < ROWS; rr++)
          for (let cc = 0; cc < COLS; cc++)
            if (grid[rr][cc] !== null) {
              ctx.fillStyle = COL_COLORS[grid[rr][cc]!];
              ctx.beginPath(); ctx.arc(OX + cc * R * 2, OY + rr * R * 2, R - 3, 0, Math.PI * 2); ctx.fill();
            }
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('BUBBLE RAID', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Tap clusters of 3+ matching bubbles · beat the 60s clock', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Time! Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${pops} pops · Space / Restart` : 'Press P or Pause to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        canvas.removeEventListener('pointerdown', onPointer);
        window.removeEventListener('keydown', key);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (down && action === 'jump') { if (!started) started = true; else if (ended) reset(); }
      }
    };
  }
};
export default engine;
