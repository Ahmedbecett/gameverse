import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Hex Bonds — original GameVerse Studio hex-tile match puzzle.
   Swap adjacent hexes to match 3+, cascade gravity, limited moves, level targets.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

const COLS = 7;
const ROWS = 8;
const R = 26;
const HW = Math.sqrt(3) * R * 0.5;
const OX = (W - COLS * HW * 2) / 2 + HW;
const OY = 90;
const COLORS = ['#22d3ee', '#a855f7', '#fde047', '#f43f5e', '#34d399'];

type Tile = { color: number; alive: boolean; y: number; targetY: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let grid: Tile[][] = [];
    let sel: { c: number; r: number } | null = null;
    let score = 0, best = bestScore.get('hex-bonds');
    let moves = 22, level = 1, target = 500, cascade = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, resolveT = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const hexCenter = (c: number, r: number) => ({
      x: OX + c * HW * 2 + (r % 2 ? HW : 0),
      y: OY + r * R * 1.5
    });

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 30;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 140) particles.splice(0, particles.length - 140);
    };

    const neighbors = (c: number, r: number) => {
      const odd = r % 2;
      const deltas = odd
        ? [[0, -1], [1, -1], [1, 0], [0, 1], [-1, 0], [-1, -1]]
        : [[0, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
      return deltas
        .map(([dc, dr]) => [c + dc, r + dr])
        .filter(([nc, nr]) => nc >= 0 && nr >= 0 && nc < COLS && nr < ROWS);
    };

    const fill = () => {
      grid = Array.from({ length: ROWS }, (_, r) =>
        Array.from({ length: COLS }, (_, c) => {
          const y = OY + r * R * 1.5;
          return { color: (Math.random() * COLORS.length) | 0, alive: true, y, targetY: y };
        })
      );
    };

    const reset = () => {
      score = 0; moves = 22; level = 1; target = 500; cascade = 0;
      sel = null; paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; resolveT = 0;
      particles = []; floats = [];
      fill();
      hooks.onScore(0);
    };

    const findMatches = () => {
      const marked = new Set<string>();
      // rows (approx as horizontal neighbors)
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const t = grid[r][c];
          if (!t.alive) continue;
          let run = [[c, r]];
          let cc = c + 1;
          while (cc < COLS && grid[r][cc].alive && grid[r][cc].color === t.color) {
            run.push([cc, r]);
            cc++;
          }
          if (run.length >= 3) run.forEach(([x, y]) => marked.add(`${x},${y}`));
          c = cc - 1;
        }
      }
      // vertical-ish columns
      for (let c = 0; c < COLS; c++) {
        for (let r = 0; r < ROWS; r++) {
          const t = grid[r][c];
          if (!t.alive) continue;
          let run = [[c, r]];
          let rr = r + 1;
          while (rr < ROWS && grid[rr][c].alive && grid[rr][c].color === t.color) {
            run.push([c, rr]);
            rr++;
          }
          if (run.length >= 3) run.forEach(([x, y]) => marked.add(`${x},${y}`));
          r = rr - 1;
        }
      }
      return [...marked].map((k) => {
        const [c, r] = k.split(',').map(Number);
        return { c, r };
      });
    };

    const applyGravity = () => {
      for (let c = 0; c < COLS; c++) {
        let write = ROWS - 1;
        for (let r = ROWS - 1; r >= 0; r--) {
          if (grid[r][c].alive) {
            if (write !== r) {
              grid[write][c] = grid[r][c];
              grid[r][c] = { color: 0, alive: false, y: grid[r][c].y, targetY: grid[r][c].y };
            }
            write--;
          }
        }
        for (let r = write; r >= 0; r--) {
          const ty = OY + r * R * 1.5;
          grid[r][c] = { color: (Math.random() * COLORS.length) | 0, alive: true, y: ty - 200, targetY: ty };
        }
      }
    };

    const resolve = () => {
      const matches = findMatches();
      if (!matches.length) return false;
      cascade++;
      const pts = matches.length * matches.length * 4 * cascade;
      score += pts;
      for (const m of matches) {
        const t = grid[m.r][m.c];
        const { x, y } = hexCenter(m.c, m.r);
        burst(x, y, COLORS[t.color], 8);
        t.alive = false;
      }
      floats.push({
        x: hexCenter(matches[0].c, matches[0].r).x,
        y: hexCenter(matches[0].c, matches[0].r).y,
        text: `+${pts}${cascade > 1 ? ` x${cascade}` : ''}`,
        life: 0.8,
        col: '#fde047'
      });
      audio.chord([523, 659, 784].slice(0, Math.min(3, cascade)), 0.1, 'triangle', 0.05);
      applyGravity();
      resolveT = 0.4;
      hooks.onScore(score);
      return true;
    };

    const endRun = (win: boolean) => {
      ended = true;
      if (win) score += moves * 20;
      audio.chord(win ? [523, 659, 784] : [330, 262, 196], 0.18, win ? 'triangle' : 'sawtooth', 0.05);
      if (score > best) { best = score; bestScore.submit('hex-bonds', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const trySwap = (a: { c: number; r: number }, b: { c: number; r: number }) => {
      const ta = grid[a.r][a.c];
      const tb = grid[b.r][b.c];
      const tmp = ta.color;
      ta.color = tb.color;
      tb.color = tmp;
      const before = score;
      cascade = 0;
      if (!resolve()) {
        // swap back
        tb.color = ta.color;
        ta.color = tmp;
        audio.beep(180, 0.08, 'square', 0.03);
        return false;
      }
      moves--;
      void before;
      // chain
      while (resolve()) { /* cascade */ }
      if (score >= target) {
        level++;
        target = 500 + (level - 1) * 400;
        moves = Math.min(28, moves + 7);
        audio.chord([440, 554, 659, 880], 0.12, 'triangle', 0.05);
        floats.push({ x: W / 2, y: H / 2, text: `LEVEL ${level}!`, life: 1.2, col: '#fde047' });
      }
      if (moves <= 0) endRun(score >= target);
      return true;
    };

    const onPointer = (e: PointerEvent) => {
      if (e.type !== 'pointerdown') return;
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused || resolveT > 0) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || W);
      const py = ((e.clientY - rect.top) * H) / (rect.height || H);
      // nearest hex
      let bestC = -1, bestR = -1, bestD = 999;
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
          const { x, y } = hexCenter(c, r);
          const d = Math.hypot(px - x, py - y);
          if (d < bestD) { bestD = d; bestC = c; bestR = r; }
        }
      if (bestD > R + 6) return;
      if (!sel) {
        sel = { c: bestC, r: bestR };
        audio.beep(440, 0.04, 'sine', 0.03);
      } else if (sel.c === bestC && sel.r === bestR) {
        sel = null;
      } else {
        const dist = Math.abs(sel.c - bestC) + Math.abs(sel.r - bestR);
        if (dist === 1) {
          trySwap(sel, { c: bestC, r: bestR });
          sel = null;
        } else {
          sel = { c: bestC, r: bestR };
        }
      }
    };
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') paused = !paused;
    };
    canvas.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (resolveT > 0) resolveT -= dt;
        cascade = Math.max(0, cascade - dt * 0.5);
        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++) {
            const t = grid[r][c];
            if (!t.alive) continue;
            t.y += (t.targetY - t.y) * Math.min(1, dt * 12);
          }
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 200 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 36 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#050816');
        bg.addColorStop(1, '#141033');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++) {
            const t = grid[r][c];
            if (!t.alive) continue;
            const { x } = hexCenter(c, r);
            const y = t.y;
            const isSel = sel && sel.c === c && sel.r === r;
            ctx.fillStyle = COLORS[t.color];
            ctx.shadowColor = COLORS[t.color];
            ctx.shadowBlur = isSel ? 18 : 8;
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
              const a = (Math.PI / 3) * i - Math.PI / 6;
              const hx = x + Math.cos(a) * R;
              const hy = y + Math.sin(a) * R;
              if (i) ctx.lineTo(hx, hy);
              else ctx.moveTo(hx, hy);
            }
            ctx.closePath();
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = 'rgba(255,255,255,.35)';
            ctx.beginPath();
            ctx.arc(x - 6, y - 7, 5, 0, Math.PI * 2);
            ctx.fill();
            if (isSel) {
              ctx.strokeStyle = '#fff';
              ctx.lineWidth = 3;
              ctx.stroke();
            }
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
          ctx.font = 'bold 20px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(f.text, f.x, f.y);
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`L${level} · TARGET ${target}`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = moves <= 4 ? '#f43f5e' : '#fde047';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText(`MOVES ${moves}`, W - 18, 32);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#141033';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Moves: ${moves}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('HEX BONDS', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Tap two adjacent hexes to swap · match 3+ · hit the target', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Out of Moves — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `Level ${level} reached · Space / Restart` : 'Press P or Pause to resume', W / 2, H / 2 + 26);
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
        if (down && action === 'jump') { if (!started) started = true; }
      }
    };
  }
};
export default engine;
