import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Neon Mines — original GameVerse Studio minefield strategy.
   Reveal cells, flag mines, numbers guide logic; timed scoring, perfect-clear bonus.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

const COLS = 10;
const ROWS = 8;
const MINES = 12;
const CELL = 40;
const OX = (W - COLS * CELL) / 2;
const OY = 88;
const NUM_COL = ['', '#38bdf8', '#34d399', '#f43f5e', '#a855f7', '#f59e0b', '#22d3ee', '#e2e8f0', '#94a3b8'];

type Cell = { mine: boolean; open: boolean; flag: boolean; n: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let grid: Cell[][] = [];
    let flags = 0, opened = 0, score = 0, best = bestScore.get('neon-mines');
    let elapsed = 0, combo = 1, comboT = 0;
    let first = true, paused = false, ended = false, won = false, reveal = false;
    let shake = 0, started = false;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const empty = () =>
      Array.from({ length: ROWS }, () =>
        Array.from({ length: COLS }, () => ({ mine: false, open: false, flag: false, n: 0 })));

    const neigh = (x: number, y: number) => {
      const out: [number, number][] = [];
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS) out.push([nx, ny]);
        }
      return out;
    };

    const place = (sx: number, sy: number) => {
      const banned = new Set([`${sx},${sy}`, ...neigh(sx, sy).map(([a, b]) => `${a},${b}`)]);
      const pool: [number, number][] = [];
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++)
          if (!banned.has(`${x},${y}`)) pool.push([x, y]);
      for (let i = pool.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      for (let i = 0; i < Math.min(MINES, pool.length); i++) {
        const [x, y] = pool[i];
        grid[y][x].mine = true;
      }
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++)
          grid[y][x].n = neigh(x, y).filter(([a, b]) => grid[b][a].mine).length;
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 30;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 140) particles.splice(0, particles.length - 140);
    };

    const open = (x: number, y: number) => {
      const c = grid[y][x];
      if (c.open || c.flag || won || ended) return;
      if (first) { first = false; place(x, y); }
      if (c.mine) {
        reveal = true; ended = true; shake = 12;
        audio.chord([300, 200, 120], 0.24, 'sawtooth', 0.055);
        burst(OX + x * CELL + CELL / 2, OY + y * CELL + CELL / 2, '#f43f5e', 26);
        if (score > best) { best = score; bestScore.submit('neon-mines', score); }
        hooks.onEnd(score);
        return;
      }
      const stack: [number, number][] = [[x, y]];
      let n = 0;
      while (stack.length) {
        const [cx, cy] = stack.pop()!;
        const cc = grid[cy][cx];
        if (cc.open || cc.flag || cc.mine) continue;
        cc.open = true;
        opened++;
        n++;
        if (cc.n === 0) for (const [nx, ny] of neigh(cx, cy)) if (!grid[ny][nx].open) stack.push([nx, ny]);
      }
      if (n > 0) {
        combo = comboT > 0 ? Math.min(combo + 1, 6) : 1;
        comboT = 2.5;
        score += n * 8 * combo;
        audio.beep(420 + combo * 40, 0.06, 'triangle', 0.04);
        hooks.onScore(score);
        if (opened >= COLS * ROWS - MINES) {
          won = true; ended = true;
          score += Math.max(0, 800 - Math.floor(elapsed) * 5);
          audio.chord([523, 659, 784, 1047], 0.16, 'triangle', 0.05);
          if (score > best) { best = score; bestScore.submit('neon-mines', score); }
          hooks.onScore(score);
          hooks.onEnd(score);
        }
      }
    };

    const flag = (x: number, y: number) => {
      const c = grid[y][x];
      if (c.open || won || ended) return;
      c.flag = !c.flag;
      flags += c.flag ? 1 : -1;
      audio.beep(c.flag ? 700 : 500, 0.05, 'square', 0.035);
    };

    const reset = () => {
      grid = empty();
      flags = 0; opened = 0; score = 0; elapsed = 0; combo = 1; comboT = 0;
      first = true; paused = false; ended = false; won = false; reveal = false;
      shake = 0; started = false;
      particles = [];
      hooks.onScore(0);
    };

    const onPointer = (e: PointerEvent) => {
      audio.unlock();
      if (e.type === 'pointerdown' && ended) { reset(); return; }
      if (!started && e.type === 'pointerdown') { started = true; return; }
      if (e.type !== 'pointerdown' || paused || ended) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || W);
      const py = ((e.clientY - rect.top) * H) / (rect.height || H);
      const x = Math.floor((px - OX) / CELL);
      const y = Math.floor((py - OY) / CELL);
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
      if (e.button === 2) flag(x, y);
      else if (grid[y][x].open && grid[y][x].n > 0) {
        // chord
        const ns = neigh(x, y);
        const fl = ns.filter(([a, b]) => grid[b][a].flag).length;
        if (fl === grid[y][x].n) ns.forEach(([a, b]) => open(a, b));
      } else open(x, y);
    };
    const onCtx = (e: Event) => e.preventDefault();
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended && (e.key === ' ' || e.key === 'Enter')) { reset(); return; }
      if (!started && (e.key === ' ' || e.key === 'Enter')) { started = true; return; }
      if (e.key === 'p' || e.key === 'P') paused = !paused;
    };
    canvas.addEventListener('pointerdown', onPointer);
    canvas.addEventListener('contextmenu', onCtx);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        comboT -= dt;
        if (comboT <= 0) combo = 1;
        shake = Math.max(0, shake - dt * 16);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#050816');
        bg.addColorStop(1, '#12102e');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (let y = 0; y < ROWS; y++)
          for (let x = 0; x < COLS; x++) {
            const c = grid[y][x];
            const px = OX + x * CELL, py = OY + y * CELL;
            const showMine = (reveal || ended) && c.mine;
            if (c.open || showMine) {
              ctx.fillStyle = c.mine && showMine && !c.flag ? 'rgba(244,63,94,.3)' : 'rgba(15,23,42,.9)';
              ctx.fillRect(px + 1, py + 1, CELL - 2, CELL - 2);
              if (c.mine && showMine) {
                ctx.fillStyle = '#f43f5e';
                ctx.shadowColor = '#f43f5e';
                ctx.shadowBlur = 8;
                ctx.beginPath(); ctx.arc(px + CELL / 2, py + CELL / 2, 9, 0, Math.PI * 2); ctx.fill();
                ctx.shadowBlur = 0;
              } else if (c.n > 0) {
                ctx.fillStyle = NUM_COL[c.n];
                ctx.font = '800 16px system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(String(c.n), px + CELL / 2, py + CELL / 2 + 1);
              }
            } else {
              const g = ctx.createLinearGradient(px, py, px, py + CELL);
              g.addColorStop(0, '#1e293b');
              g.addColorStop(1, '#0f172a');
              ctx.fillStyle = g;
              ctx.fillRect(px + 1, py + 1, CELL - 2, CELL - 2);
              ctx.strokeStyle = 'rgba(56,189,248,.3)';
              ctx.strokeRect(px + 2, py + 2, CELL - 4, CELL - 4);
              if (c.flag) {
                ctx.fillStyle = '#fde047';
                ctx.shadowColor = '#facc15';
                ctx.shadowBlur = 8;
                ctx.beginPath();
                ctx.moveTo(px + 12, py + 10);
                ctx.lineTo(px + 12, py + 26);
                ctx.lineTo(px + 24, py + 18);
                ctx.closePath();
                ctx.fill();
                ctx.shadowBlur = 0;
              }
            }
          }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 16, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 14px system-ui, sans-serif';
        ctx.fillText(`⏱ ${elapsed.toFixed(1)}s`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#f43f5e';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText(`💣 ${Math.max(0, MINES - flags)}`, W - 16, 32);
        if (combo > 1) {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#fde047';
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.fillText(`COMBO x${combo}`, 16, 54);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#12102e';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Flags: ${MINES - flags}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('NEON MINES', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Left-click open · right-click flag · click numbers to chord', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(won ? `Cleared! — Score ${score}` : paused ? 'Paused' : `Boom! — Score ${score}`, W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(won ? 'Space / Restart for a new field' : paused ? 'Press P or Pause to resume' : 'Space / Restart to try again', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        canvas.removeEventListener('pointerdown', onPointer);
        canvas.removeEventListener('contextmenu', onCtx);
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
