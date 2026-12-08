import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Metro Merge — original GameVerse Studio line-swap puzzle.
   Swap adjacent track tiles to connect the station to every outlet.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Kind = 'empty' | 'straight' | 'corner' | 'tee' | 'station' | 'outlet';

const COLS = 6;
const ROWS = 6;
const CELL = 54;
const OX = (W - COLS * CELL) / 2;
const OY = (H - ROWS * CELL) / 2 + 14;

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let grid: { kind: Kind; rot: number; powered: boolean }[][] = [];
    let sel: { c: number; r: number } | null = null;
    let moves = 0, maxMoves = 30, score = 0, best = bestScore.get('metro-merge');
    let level = 1, outletsTotal = 0, outletsLit = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, celebrate = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const exitsOf = (kind: Kind, rot: number): number[] => {
      const base: number[] =
        kind === 'straight' ? [1, 3] :
        kind === 'corner' ? [0, 1] :
        kind === 'tee' ? [0, 1, 3] :
        kind === 'station' ? [1] :
        kind === 'outlet' ? [1, 3] :
        [];
      return base.map((d) => (d + rot) % 4);
    };
    const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

    const trace = () => {
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) grid[r][c].powered = false;
      let src: { c: number; r: number } | null = null;
      for (let r = 0; r < ROWS && !src; r++)
        for (let c = 0; c < COLS; c++)
          if (grid[r][c].kind === 'station') { src = { c, r }; break; }
      if (!src) return;
      const seen = new Set<string>();
      const queue: { c: number; r: number; entry: number }[] = [{ c: src.c, r: src.r, entry: -1 }];
      seen.add(`${src.c},${src.r}`);
      outletsLit = 0;
      while (queue.length) {
        const { c, r, entry } = queue.shift()!;
        const cell = grid[r][c];
        cell.powered = true;
        if (cell.kind === 'outlet') outletsLit++;
        const ex = exitsOf(cell.kind, cell.rot);
        if (cell.kind !== 'station' && entry >= 0 && !ex.includes(entry)) continue;
        const outs = cell.kind === 'station' ? ex : ex.filter((d) => d !== entry);
        for (const d of (outs.length ? outs : ex)) {
          const nc = c + DIRS[d][0], nr = r + DIRS[d][1];
          if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
          const key = `${nc},${nr}`;
          if (seen.has(key)) continue;
          const nEx = exitsOf(grid[nr][nc].kind, grid[nr][nc].rot);
          const back = (d + 2) % 4;
          if (!nEx.includes(back) && grid[nr][nc].kind !== 'station') continue;
          seen.add(key);
          queue.push({ c: nc, r: nr, entry: back });
        }
      }
    };

    const build = (lv: number) => {
      grid = Array.from({ length: ROWS }, () =>
        Array.from({ length: COLS }, () => ({ kind: 'empty' as Kind, rot: 0, powered: false })));
      outletsTotal = 0;
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
          if (Math.random() < 0.1) continue;
          const roll = Math.random();
          let kind: Kind = 'straight';
          if (roll < 0.34) kind = 'straight';
          else if (roll < 0.68) kind = 'corner';
          else if (roll < 0.9) kind = 'tee';
          else kind = 'outlet';
          if (kind === 'outlet') outletsTotal++;
          grid[r][c] = { kind, rot: (Math.random() * 4) | 0, powered: false };
        }
      grid[0][0] = { kind: 'station', rot: 1, powered: false };
      // ensure ≥2 outlets
      for (let i = 0; i < ROWS * COLS && outletsTotal < 2; i++) {
        const r = (Math.random() * ROWS) | 0;
        const c = (Math.random() * COLS) | 0;
        if (grid[r][c].kind !== 'station' && grid[r][c].kind !== 'outlet') {
          grid[r][c] = { kind: 'outlet', rot: (Math.random() * 4) | 0, powered: false };
          outletsTotal++;
        }
      }
      moves = 0;
      maxMoves = 26 + lv * 2;
      sel = null;
      celebrate = 0;
      trace();
    };

    const reset = () => {
      level = 1; score = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0;
      particles = [];
      build(1);
      hooks.onScore(0);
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

    const adjacent = (a: { c: number; r: number }, b: { c: number; r: number }) =>
      Math.abs(a.c - b.c) + Math.abs(a.r - b.r) === 1;

    const doSwap = (a: { c: number; r: number }, b: { c: number; r: number }) => {
      const ca = grid[a.r][a.c];
      const cb = grid[b.r][b.c];
      if (ca.kind === 'station' || cb.kind === 'station') {
        audio.beep(180, 0.06, 'square', 0.03);
        return;
      }
      grid[a.r][a.c] = cb;
      grid[b.r][b.c] = ca;
      moves++;
      audio.beep(440 + (moves % 5) * 40, 0.05, 'triangle', 0.035);
      trace();
      if (outletsLit >= outletsTotal && outletsTotal > 0) onWin();
      else if (moves >= maxMoves) {
        ended = true;
        audio.chord([330, 262, 196], 0.18, 'sawtooth', 0.05);
        if (score > best) { best = score; bestScore.submit('metro-merge', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
      }
      hooks.onScore(score);
    };

    const onWin = () => {
      const pts = 120 * level + Math.max(0, maxMoves - moves) * 10;
      score += pts;
      celebrate = 0.9;
      shake = 8;
      audio.chord([523, 659, 784], 0.14, 'triangle', 0.05);
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++)
          if (grid[r][c].powered) burst(OX + c * CELL + CELL / 2, OY + r * CELL + CELL / 2, '#22c55e', 2);
      hooks.onScore(score);
      if (score > best) best = score;
      if (level >= 6) {
        ended = true;
        if (score > best) { best = score; bestScore.submit('metro-merge', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
      } else {
        level++;
        build(level);
        hooks.onScore(score);
      }
    };

    const onPointer = (e: PointerEvent) => {
      if (e.type !== 'pointerdown') return;
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused || celebrate > 0) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const py = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      const c = Math.floor((px - OX) / CELL);
      const r = Math.floor((py - OY) / CELL);
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS) { sel = null; return; }
      const cr = { c, r };
      if (!sel) { sel = cr; audio.beep(600, 0.04, 'sine', 0.03); return; }
      if (sel.c === cr.c && sel.r === cr.r) { sel = null; return; }
      if (adjacent(sel, cr)) {
        doSwap(sel, cr);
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
    canvas.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (celebrate > 0) celebrate -= dt;
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0c4a6e');
        bg.addColorStop(1, '#164e63');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++) {
            const cell = grid[r][c];
            const x = OX + c * CELL, y = OY + r * CELL;
            ctx.fillStyle = 'rgba(15,23,42,.85)';
            ctx.fillRect(x, y, CELL, CELL);
            ctx.strokeStyle = sel && sel.c === c && sel.r === r
              ? '#fde047'
              : 'rgba(148,163,184,.25)';
            ctx.lineWidth = sel && sel.c === c && sel.r === r ? 3 : 1;
            ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
            if (cell.kind === 'empty') continue;

            const cx = x + CELL / 2, cy = y + CELL / 2;
            const railCol = cell.powered ? '#22c55e' : '#94a3b8';
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate((cell.rot * Math.PI) / 2);
            ctx.strokeStyle = railCol;
            ctx.lineWidth = 8;
            ctx.lineCap = 'round';
            if (cell.powered) {
              ctx.shadowColor = '#4ade80';
              ctx.shadowBlur = 12;
            }
            // rails (double line look)
            ctx.beginPath();
            if (cell.kind === 'straight') {
              ctx.moveTo(-22, -3); ctx.lineTo(22, -3);
              ctx.moveTo(-22, 3); ctx.lineTo(22, 3);
            } else if (cell.kind === 'corner') {
              ctx.moveTo(-22, -3); ctx.lineTo(0, -3); ctx.lineTo(0, -22);
              ctx.moveTo(-22, 3); ctx.lineTo(3, 3); ctx.lineTo(3, -22);
            } else if (cell.kind === 'tee') {
              ctx.moveTo(-22, -3); ctx.lineTo(0, -3); ctx.lineTo(0, -22);
              ctx.moveTo(-22, 3); ctx.lineTo(3, 3); ctx.lineTo(3, -22);
              ctx.moveTo(0, -3); ctx.lineTo(22, -3);
              ctx.moveTo(3, 3); ctx.lineTo(22, 3);
            } else if (cell.kind === 'station') {
              ctx.moveTo(0, -3); ctx.lineTo(22, -3);
              ctx.moveTo(0, 3); ctx.lineTo(22, 3);
            } else if (cell.kind === 'outlet') {
              ctx.moveTo(-22, -3); ctx.lineTo(0, -3);
              ctx.moveTo(-22, 3); ctx.lineTo(3, 3);
              ctx.moveTo(0, -3); ctx.lineTo(22, -3);
              ctx.moveTo(3, 3); ctx.lineTo(22, 3);
            }
            ctx.stroke();
            ctx.shadowBlur = 0;
            ctx.restore();

            if (cell.kind === 'station') {
              ctx.fillStyle = '#f59e0b';
              ctx.shadowColor = '#fbbf24';
              ctx.shadowBlur = 16;
              ctx.beginPath();
              ctx.roundRect?.(cx - 14, cy - 14, 28, 28, 6);
              ctx.fill();
              ctx.shadowBlur = 0;
              ctx.fillStyle = '#451a03';
              ctx.font = 'bold 14px system-ui, sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('M', cx, cy + 1);
            } else if (cell.kind === 'outlet') {
              const col = cell.powered ? '#22c55e' : '#334155';
              ctx.fillStyle = col;
              ctx.shadowColor = cell.powered ? '#4ade80' : 'transparent';
              ctx.shadowBlur = cell.powered ? 16 : 0;
              ctx.beginPath();
              ctx.roundRect?.(cx - 12, cy - 12, 24, 24, 6);
              ctx.fill();
              ctx.shadowBlur = 0;
              ctx.fillStyle = cell.powered ? '#052e16' : '#64748b';
              ctx.font = 'bold 12px system-ui, sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('⌂', cx, cy + 1);
            }
          }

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
        ctx.fillText(`SCORE ${score}`, 18, 36);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`LINE ${level}/6 · ${outletsLit}/${outletsTotal} LIT`, W / 2, 36);
        ctx.textAlign = 'right';
        ctx.fillStyle = moves >= maxMoves - 3 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`MOVES ${moves}/${maxMoves}`, W - 18, 36);
        if (celebrate > 0) {
          ctx.textAlign = 'center';
          ctx.fillStyle = '#22c55e';
          ctx.font = 'bold 22px system-ui, sans-serif';
          ctx.fillText('ALL LINES LIVE!', W / 2, OY - 6);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#164e63';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Lit: ${outletsLit}/${outletsTotal} Moves: ${moves}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('METRO MERGE', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Tap two adjacent tiles to swap · power every ⌂ from the M station', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.75)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Service Halted — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${outletsLit}/${outletsTotal} lit · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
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
