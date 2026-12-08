import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Hex Blast — original GameVerse Studio hex-matching buster.
   Swap adjacent hexes to match 3+ of a color; chain reactions cascade.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

const COLS = 7;
const ROWS = 7;
const SIZE = 34;
const HEX_W = SIZE * 2;
const HEX_H = Math.sqrt(3) * SIZE;
const OX = (W - COLS * HEX_W * 0.75) / 2 - SIZE / 2;
const OY = (H - ROWS * HEX_H) / 2 + 6;

const COLORS = ['#f43f5e', '#f59e0b', '#22c55e', '#22d3ee', '#a855f7'];
const NAMES = ['red', 'amber', 'green', 'cyan', 'violet'];

type Cell = { color: number; scale: number; removing: number; offset: number } | null;

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let grid: Cell[][] = [];
    let score = 0, best = bestScore.get('hex-blast');
    let moves = 30, combo = 0;
    let sel: { c: number; r: number } | null = null;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, cascade = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const hexCenter = (c: number, r: number) => ({
      x: OX + SIZE + c * HEX_W * 0.75,
      y: OY + SIZE + r * HEX_H + (c % 2 ? HEX_H / 2 : 0)
    });

    const neighbors = (c: number, r: number): [number, number][] => {
      const odd = c % 2;
      const deltas: [number, number][] = odd
        ? [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]]
        : [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]];
      return deltas
        .map(([dc, dr]) => [c + dc, r + dr] as [number, number])
        .filter(([cc, rr]) => cc >= 0 && rr >= 0 && cc < COLS && rr < ROWS);
    };

    const randomColor = () => (Math.random() * COLORS.length) | 0;

    const fillEmpty = () => {
      for (let c = 0; c < COLS; c++) {
        for (let r = ROWS - 1; r >= 0; r--) {
          if (!grid[r][c]) {
            let rr = r;
            while (rr > 0 && !grid[rr - 1][c]) rr--;
            // pull from above
            if (rr > 0) {
              const above = grid[rr - 1][c];
              grid[r][c] = above;
              grid[rr - 1][c] = null;
              if (above) above.offset = -40;
            } else {
              grid[r][c] = { color: randomColor(), scale: 1, removing: 0, offset: -60 };
            }
          }
        }
      }
    };

    const findMatches = (): [number, number][][] => {
      const groups: [number, number][][] = [];
      const seen = new Set<string>();
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
          const cell = grid[r][c];
          if (!cell || cell.removing > 0) continue;
          const key = `${c},${r}`;
          if (seen.has(key)) continue;
          // BFS same color
          const group: [number, number][] = [];
          const queue: [number, number][] = [[c, r]];
          seen.add(key);
          while (queue.length) {
            const [cc, rr] = queue.pop()!;
            group.push([cc, rr]);
            for (const [nc, nr] of neighbors(cc, rr)) {
              const nKey = `${nc},${nr}`;
              const nCell = grid[nr][nc];
              if (!nCell || nCell.removing > 0 || seen.has(nKey)) continue;
              if (nCell.color === cell.color) {
                seen.add(nKey);
                queue.push([nc, nr]);
              }
            }
          }
          if (group.length >= 3) groups.push(group);
        }
      return groups;
    };

    const burstAt = (c: number, r: number, col: string, n: number) => {
      if (!rich) return;
      const { x, y } = hexCenter(c, r);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 35;
        particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 160) particles.splice(0, particles.length - 160);
    };

    const clearMatches = (groups: [number, number][][]) => {
      if (!groups.length) return false;
      combo++;
      let n = 0;
      for (const g of groups) {
        for (const [c, r] of g) {
          const cell = grid[r][c];
          if (cell && !cell.removing) {
            cell.removing = 0.25;
            burstAt(c, r, COLORS[cell.color], 8);
            n++;
          }
        }
      }
      const pts = n * 10 * combo;
      score += pts;
      audio.beep(500 + combo * 90, 0.08, 'triangle', 0.05);
      hooks.onScore(score);
      if (n >= 6) audio.chord([523, 659, 784], 0.1, 'sine', 0.04);
      return true;
    };

    const reset = () => {
      score = 0; moves = 30; combo = 0;
      sel = null;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; cascade = 0;
      particles = [];
      grid = Array.from({ length: ROWS }, () =>
        Array.from({ length: COLS }, () => ({
          color: randomColor(), scale: 1, removing: 0, offset: 0
        })));
      // avoid initial matches
      for (let attempt = 0; attempt < 40; attempt++) {
        const g = findMatches();
        if (!g.length) break;
        for (const grp of g)
          for (const [c, r] of grp) grid[r][c]!.color = randomColor();
      }
      hooks.onScore(0);
    };

    const trySwap = (c1: number, r1: number, c2: number, r2: number) => {
      const a = grid[r1][c1];
      const b = grid[r2][c2];
      if (!a || !b) return;
      grid[r1][c1] = b;
      grid[r2][c2] = a;
      const matches = findMatches();
      if (matches.length) {
        moves--;
        combo = 0;
        clearMatches(matches);
        cascade = 0.3;
        audio.beep(420, 0.05, 'sine', 0.04);
        if (moves <= 0 && score < 0) { /* unreachable guard */ }
        if (moves <= 0) {
          // will end after cascades settle
        }
        hooks.onScore(score);
      } else {
        // revert
        grid[r1][c1] = a;
        grid[r2][c2] = b;
        audio.beep(180, 0.06, 'square', 0.03);
      }
    };

    const cellAtPoint = (px: number, py: number): { c: number; r: number } | null => {
      let bestD = 1e9;
      let bestCR: { c: number; r: number } | null = null;
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
          const { x, y } = hexCenter(c, r);
          const d = Math.hypot(px - x, py - y);
          if (d < bestD && d < SIZE + 4) {
            bestD = d;
            bestCR = { c, r };
          }
        }
      return bestCR;
    };

    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused || cascade > 0 || moves <= 0) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const py = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      const cr = cellAtPoint(px, py);
      if (!cr) { sel = null; return; }
      if (!sel) { sel = cr; audio.beep(600, 0.04, 'sine', 0.03); return; }
      if (sel.c === cr.c && sel.r === cr.r) { sel = null; return; }
      const adj = neighbors(sel.c, sel.r).some(([nc, nr]) => nc === cr.c && nr === cr.r);
      if (adj) {
        trySwap(sel.c, sel.r, cr.c, cr.r);
        sel = null;
      } else {
        sel = cr;
        audio.beep(600, 0.04, 'sine', 0.03);
      }
    };
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') paused = !paused;
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (cascade > 0) cascade -= dt;

        // animate removing
        let anyRemoving = false;
        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++) {
            const cell = grid[r][c];
            if (!cell) continue;
            if (cell.removing > 0) {
              anyRemoving = true;
              cell.removing -= dt;
              cell.scale = Math.max(0, cell.removing / 0.25);
              if (cell.removing <= 0) {
                grid[r][c] = null;
              }
            } else if (cell.offset !== 0) {
              cell.offset += (0 - cell.offset) * Math.min(1, dt * 14);
              if (Math.abs(cell.offset) < 1) cell.offset = 0;
            }
            cell.scale += (1 - cell.scale) * Math.min(1, dt * 10);
          }

        if (!anyRemoving && cascade <= 0) {
          const matches = findMatches();
          if (matches.length) {
            combo++;
            clearMatches(matches);
            cascade = 0.3;
          } else {
            // fill and check moves
            let hadEmpty = false;
            for (let r = 0; r < ROWS; r++)
              for (let c = 0; c < COLS; c++) if (!grid[r][c]) hadEmpty = true;
            if (hadEmpty) {
              fillEmpty();
              cascade = 0.2;
            } else if (moves <= 0) {
              ended = true;
              if (score > best) { best = score; bestScore.submit('hex-blast', score); }
              hooks.onScore(score);
              hooks.onEnd(score);
            } else if (score >= 2500) {
              // target reached
              ended = true;
              score += 500;
              if (score > best) { best = score; bestScore.submit('hex-blast', score); }
              hooks.onScore(score);
              hooks.onEnd(score);
            }
          }
        }

        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0f172a');
        bg.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++) {
            const cell = grid[r][c];
            if (!cell) continue;
            const { x, y } = hexCenter(c, r);
            const yy = y + cell.offset;
            const s = cell.scale;
            if (s <= 0.02) continue;
            ctx.save();
            ctx.translate(x, yy);
            ctx.scale(s, s);
            // hex
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
              const a = (Math.PI / 3) * i - Math.PI / 6;
              const hx = Math.cos(a) * (SIZE - 4);
              const hy = Math.sin(a) * (SIZE - 4);
              if (i === 0) ctx.moveTo(hx, hy);
              else ctx.lineTo(hx, hy);
            }
            ctx.closePath();
            ctx.fillStyle = COLORS[cell.color];
            ctx.shadowColor = COLORS[cell.color];
            ctx.shadowBlur = sel && sel.c === c && sel.r === r ? 18 : 6;
            ctx.fill();
            ctx.shadowBlur = 0;
            if (sel && sel.c === c && sel.r === r) {
              ctx.strokeStyle = '#fff';
              ctx.lineWidth = 3;
              ctx.stroke();
            } else {
              ctx.strokeStyle = 'rgba(15,23,42,.45)';
              ctx.lineWidth = 2;
              ctx.stroke();
            }
            // shine
            ctx.fillStyle = 'rgba(255,255,255,.22)';
            ctx.beginPath();
            ctx.ellipse(-6, -8, 8, 5, -0.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = combo > 1 ? '#fde047' : '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(combo > 1 ? `COMBO ×${combo}` : 'TARGET 2500', W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = moves <= 5 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText(`MOVES ${moves}`, W - 18, 32);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#1e1b4b';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Moves: ${moves}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('HEX BLAST', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Tap two adjacent hexes to swap · match 3+ · reach 2500 before moves run out', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.75)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Board Clear — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `Moves left ${Math.max(0, moves)} · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        canvas.removeEventListener('pointerdown', onDown);
        window.removeEventListener('keydown', key);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (down && action === 'jump') {
          if (!started) started = true;
          else if (ended) reset();
        }
      }
    };
  }
};
export default engine;
