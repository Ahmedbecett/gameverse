import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Candy Cascade — original GameVerse Studio match-3 faller.
   Swap candies in columns; matches of 3+ clear and cascade down.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

const COLS = 7;
const ROWS = 7;
const SIZE = 48;
const GAP = 6;
const OX = (W - COLS * (SIZE + GAP)) / 2 + GAP / 2;
const OY = (H - ROWS * (SIZE + GAP)) / 2 + 8;
const KINDS = 5;
const KIND_COL = ['#f43f5e', '#f59e0b', '#22c55e', '#22d3ee', '#a855f7'];

type Cand = { kind: number; scale: number; removing: number; offset: number } | null;

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let grid: Cand[][] = [];
    let score = 0, best = bestScore.get('candy-cascade');
    let moves = 25, combo = 0;
    let sel: { c: number; r: number } | null = null;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, cascade = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const cellXY = (c: number, r: number) => ({
      x: OX + c * (SIZE + GAP),
      y: OY + r * (SIZE + GAP)
    });

    const randKind = () => (Math.random() * KINDS) | 0;

    const fillEmpty = () => {
      for (let c = 0; c < COLS; c++) {
        for (let r = ROWS - 1; r >= 0; r--) {
          if (!grid[r][c]) {
            let rr = r;
            while (rr > 0 && !grid[rr - 1][c]) rr--;
            if (rr > 0) {
              const above = grid[rr - 1][c];
              grid[r][c] = above;
              grid[rr - 1][c] = null;
              if (above) above.offset = -50;
            } else {
              grid[r][c] = { kind: randKind(), scale: 1, removing: 0, offset: -60 };
            }
          }
        }
      }
    };

    const findMatches = (): [number, number][][] => {
      const groups: [number, number][][] = [];
      // rows
      for (let r = 0; r < ROWS; r++) {
        let run = 1;
        for (let c = 1; c <= COLS; c++) {
          const prev = grid[r][c - 1];
          const cur = c < COLS ? grid[r][c] : null;
          if (cur && prev && !cur.removing && !prev.removing && cur.kind === prev.kind) {
            run++;
          } else {
            if (run >= 3) {
              const g: [number, number][] = [];
              for (let k = c - run; k < c; k++) g.push([k, r]);
              groups.push(g);
            }
            run = 1;
          }
        }
      }
      // cols
      for (let c = 0; c < COLS; c++) {
        let run = 1;
        for (let r = 1; r <= ROWS; r++) {
          const prev = grid[r - 1][c];
          const cur = r < ROWS ? grid[r][c] : null;
          if (cur && prev && !cur.removing && !prev.removing && cur.kind === prev.kind) {
            run++;
          } else {
            if (run >= 3) {
              const g: [number, number][] = [];
              for (let k = r - run; k < r; k++) g.push([c, k]);
              groups.push(g);
            }
            run = 1;
          }
        }
      }
      return groups;
    };

    const clearMatches = (groups: [number, number][][]) => {
      if (!groups.length) return;
      combo++;
      let n = 0;
      for (const g of groups) {
        for (const [c, r] of g) {
          const cell = grid[r][c];
          if (cell && !cell.removing) {
            cell.removing = 0.22;
            const { x, y } = cellXY(c, r);
            for (let i = 0; i < 6; i++) {
              particles.push({
                x: x + SIZE / 2, y: y + SIZE / 2,
                vx: (Math.random() - 0.5) * 160,
                vy: (Math.random() - 0.5) * 160 - 40,
                life: 0.4,
                col: KIND_COL[cell.kind]
              });
            }
            n++;
          }
        }
      }
      const pts = n * 15 * combo;
      score += pts;
      audio.beep(520 + combo * 100, 0.08, 'triangle', 0.05);
      if (n >= 5) audio.chord([523, 659, 784], 0.1, 'sine', 0.04);
      hooks.onScore(score);
    };

    const reset = () => {
      score = 0; moves = 25; combo = 0;
      sel = null;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; cascade = 0;
      particles = [];
      grid = Array.from({ length: ROWS }, () =>
        Array.from({ length: COLS }, () => ({
          kind: randKind(), scale: 1, removing: 0, offset: 0
        })));
      for (let attempt = 0; attempt < 50; attempt++) {
        const g = findMatches();
        if (!g.length) break;
        for (const grp of g)
          for (const [c, r] of grp) if (grid[r][c]) grid[r][c]!.kind = randKind();
      }
      hooks.onScore(0);
    };

    const adjacent = (a: { c: number; r: number }, b: { c: number; r: number }) =>
      Math.abs(a.c - b.c) + Math.abs(a.r - b.r) === 1;

    const trySwap = (a: { c: number; r: number }, b: { c: number; r: number }) => {
      const ca = grid[a.r][a.c];
      const cb = grid[b.r][b.c];
      if (!ca || !cb) return;
      grid[a.r][a.c] = cb;
      grid[b.r][b.c] = ca;
      const matches = findMatches();
      if (matches.length) {
        moves--;
        combo = 0;
        clearMatches(matches);
        cascade = 0.28;
        audio.beep(420, 0.05, 'sine', 0.04);
        hooks.onScore(score);
      } else {
        grid[a.r][a.c] = ca;
        grid[b.r][b.c] = cb;
        audio.beep(180, 0.06, 'square', 0.03);
      }
    };

    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused || cascade > 0 || moves <= 0) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const py = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      const c = Math.floor((px - OX) / (SIZE + GAP));
      const r = Math.floor((py - OY) / (SIZE + GAP));
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS) { sel = null; return; }
      const cr = { c, r };
      if (!sel) { sel = cr; audio.beep(620, 0.04, 'sine', 0.03); return; }
      if (sel.c === cr.c && sel.r === cr.r) { sel = null; return; }
      if (adjacent(sel, cr)) {
        trySwap(sel, cr);
        sel = null;
      } else {
        sel = cr;
        audio.beep(620, 0.04, 'sine', 0.03);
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

        let anyRemoving = false;
        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++) {
            const cell = grid[r][c];
            if (!cell) continue;
            if (cell.removing > 0) {
              anyRemoving = true;
              cell.removing -= dt;
              cell.scale = Math.max(0, cell.removing / 0.22);
              if (cell.removing <= 0) grid[r][c] = null;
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
            cascade = 0.28;
          } else {
            let hadEmpty = false;
            for (let r = 0; r < ROWS; r++)
              for (let c = 0; c < COLS; c++) if (!grid[r][c]) hadEmpty = true;
            if (hadEmpty) {
              fillEmpty();
              cascade = 0.2;
            } else if (moves <= 0 || score >= 3000) {
              ended = true;
              if (score > best) { best = score; bestScore.submit('candy-cascade', score); }
              hooks.onScore(score);
              hooks.onEnd(score);
            }
          }
        }

        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 200 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#4a044e');
        bg.addColorStop(1, '#831843');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++) {
            const cell = grid[r][c];
            if (!cell) continue;
            const { x, y } = cellXY(c, r);
            const yy = y + cell.offset;
            const s = cell.scale;
            if (s <= 0.02) continue;
            ctx.save();
            ctx.translate(x + SIZE / 2, yy + SIZE / 2);
            ctx.scale(s, s);
            ctx.fillStyle = KIND_COL[cell.kind];
            ctx.shadowColor = KIND_COL[cell.kind];
            ctx.shadowBlur = sel && sel.c === c && sel.r === r ? 18 : 8;
            ctx.beginPath();
            ctx.roundRect?.(-SIZE / 2, -SIZE / 2, SIZE, SIZE, 12);
            ctx.fill();
            ctx.shadowBlur = 0;
            if (sel && sel.c === c && sel.r === r) {
              ctx.strokeStyle = '#fff';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.roundRect?.(-SIZE / 2, -SIZE / 2, SIZE, SIZE, 12);
              ctx.stroke();
            }
            // gloss
            ctx.fillStyle = 'rgba(255,255,255,.28)';
            ctx.beginPath();
            ctx.ellipse(-8, -10, 10, 6, -0.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#fff';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = combo > 1 ? '#fde047' : 'rgba(255,255,255,.7)';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(combo > 1 ? `COMBO ×${combo}` : 'TARGET 3000', W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = moves <= 5 ? '#f43f5e' : 'rgba(255,255,255,.85)';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText(`MOVES ${moves}`, W - 18, 32);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,.45)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#831843';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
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
        ctx.fillText('CANDY CASCADE', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Tap two adjacent candies to swap · match 3+ · reach 3000 before moves end', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.75)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Sugar Rush — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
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
