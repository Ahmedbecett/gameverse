import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Prism Plumber — original GameVerse Studio pipe-rotation puzzle.
   Rotate pipe segments so water flows from source to every outlet.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Kind = 'empty' | 'straight' | 'corner' | 'tee' | 'source' | 'outlet';

const COLS = 6;
const ROWS = 6;
const CELL = 54;
const OX = (W - COLS * CELL) / 2;
const OY = (H - ROWS * CELL) / 2 + 12;

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let grid: { kind: Kind; rot: number; wet: boolean }[][] = [];
    let moves = 0, maxMoves = 26, score = 0, best = bestScore.get('prism-plumber');
    let level = 1, outletsTotal = 0, outletsWet = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, celebrate = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const exitsOf = (kind: Kind, rot: number): number[] => {
      const base: number[] =
        kind === 'straight' ? [1, 3] :
        kind === 'corner' ? [0, 1] :
        kind === 'tee' ? [0, 1, 3] :
        kind === 'source' ? [1] :
        kind === 'outlet' ? [1, 3] :
        [];
      return base.map((d) => (d + rot) % 4);
    };
    const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

    const trace = () => {
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) grid[r][c].wet = false;
      let src: { c: number; r: number } | null = null;
      for (let r = 0; r < ROWS && !src; r++)
        for (let c = 0; c < COLS; c++)
          if (grid[r][c].kind === 'source') { src = { c, r }; break; }
      if (!src) return;
      const seen = new Set<string>();
      const queue: { c: number; r: number; entry: number }[] = [{ c: src.c, r: src.r, entry: -1 }];
      seen.add(`${src.c},${src.r}`);
      outletsWet = 0;
      while (queue.length) {
        const { c, r, entry } = queue.shift()!;
        const cell = grid[r][c];
        cell.wet = true;
        if (cell.kind === 'outlet') outletsWet++;
        const ex = exitsOf(cell.kind, cell.rot);
        if (cell.kind !== 'source' && entry >= 0 && !ex.includes(entry)) continue;
        const outs = cell.kind === 'source' ? ex : ex.filter((d) => d !== entry);
        for (const d of (outs.length ? outs : ex)) {
          const nc = c + DIRS[d][0], nr = r + DIRS[d][1];
          if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
          const key = `${nc},${nr}`;
          if (seen.has(key)) continue;
          const nEx = exitsOf(grid[nr][nc].kind, grid[nr][nc].rot);
          const back = (d + 2) % 4;
          if (!nEx.includes(back) && grid[nr][nc].kind !== 'source') continue;
          seen.add(key);
          queue.push({ c: nc, r: nr, entry: back });
        }
      }
    };

    const build = (lv: number) => {
      grid = Array.from({ length: ROWS }, () =>
        Array.from({ length: COLS }, () => ({ kind: 'empty' as Kind, rot: 0, wet: false })));
      outletsTotal = 0;
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
          if (Math.random() < 0.12) continue;
          const roll = Math.random();
          let kind: Kind = 'straight';
          if (roll < 0.32) kind = 'straight';
          else if (roll < 0.65) kind = 'corner';
          else if (roll < 0.88) kind = 'tee';
          else kind = 'outlet';
          if (kind === 'outlet') outletsTotal++;
          grid[r][c] = { kind, rot: (Math.random() * 4) | 0, wet: false };
        }
      grid[0][0] = { kind: 'source', rot: 1, wet: false };
      // ensure ≥2 outlets
      let outlets = outletsTotal;
      for (let i = 0; outlets < 2 && i < ROWS * COLS; i++) {
        const r = (Math.random() * ROWS) | 0;
        const c = (Math.random() * COLS) | 0;
        if (grid[r][c].kind !== 'source' && grid[r][c].kind !== 'outlet') {
          grid[r][c] = { kind: 'outlet', rot: (Math.random() * 4) | 0, wet: false };
          outlets++;
          outletsTotal++;
        }
      }
      moves = 0;
      maxMoves = 24 + lv * 2;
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

    const onWin = () => {
      const pts = 100 * level + Math.max(0, maxMoves - moves) * 12;
      score += pts;
      celebrate = 0.9;
      shake = 8;
      audio.chord([523, 659, 784], 0.14, 'triangle', 0.05);
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++)
          if (grid[r][c].wet) burst(OX + c * CELL + CELL / 2, OY + r * CELL + CELL / 2, '#22d3ee', 2);
      hooks.onScore(score);
      if (score > best) best = score;
      if (level >= 6) {
        ended = true;
        if (score > best) { best = score; bestScore.submit('prism-plumber', score); }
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
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return;
      const cell = grid[r][c];
      if (cell.kind === 'empty' || cell.kind === 'source') return;
      cell.rot = (cell.rot + 1) % 4;
      moves++;
      audio.beep(440 + (moves % 5) * 50, 0.05, 'triangle', 0.035);
      trace();
      if (outletsWet >= outletsTotal && outletsTotal > 0) onWin();
      else if (moves >= maxMoves) {
        ended = true;
        audio.chord([330, 262, 196], 0.18, 'sawtooth', 0.05);
        if (score > best) { best = score; bestScore.submit('prism-plumber', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
      }
      hooks.onScore(score);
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
        bg.addColorStop(0, '#082f49');
        bg.addColorStop(1, '#134e4a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++) {
            const cell = grid[r][c];
            const x = OX + c * CELL, y = OY + r * CELL;
            ctx.fillStyle = 'rgba(15,23,42,.8)';
            ctx.fillRect(x, y, CELL, CELL);
            ctx.strokeStyle = 'rgba(148,163,184,.2)';
            ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
            if (cell.kind === 'empty') continue;
            const cx = x + CELL / 2, cy = y + CELL / 2;
            const pipeCol = cell.wet ? '#22d3ee' : '#64748b';
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate((cell.rot * Math.PI) / 2);
            ctx.strokeStyle = pipeCol;
            ctx.lineWidth = 9;
            ctx.lineCap = 'round';
            if (cell.wet) {
              ctx.shadowColor = '#67e8f9';
              ctx.shadowBlur = 12;
            }
            ctx.beginPath();
            if (cell.kind === 'straight') { ctx.moveTo(-22, 0); ctx.lineTo(22, 0); }
            else if (cell.kind === 'corner') { ctx.moveTo(-22, 0); ctx.lineTo(0, 0); ctx.lineTo(0, -22); }
            else if (cell.kind === 'tee') {
              ctx.moveTo(-22, 0); ctx.lineTo(0, 0); ctx.lineTo(0, -22);
              ctx.moveTo(0, 0); ctx.lineTo(22, 0);
            } else if (cell.kind === 'source') {
              ctx.moveTo(0, 0); ctx.lineTo(22, 0);
            } else if (cell.kind === 'outlet') {
              ctx.moveTo(-22, 0); ctx.lineTo(0, 0);
              ctx.moveTo(0, 0); ctx.lineTo(22, 0);
            }
            ctx.stroke();
            ctx.shadowBlur = 0;
            ctx.restore();

            if (cell.kind === 'source') {
              ctx.fillStyle = '#22d3ee';
              ctx.shadowColor = '#67e8f9';
              ctx.shadowBlur = 14;
              ctx.beginPath(); ctx.arc(cx, cy, 12, 0, Math.PI * 2); ctx.fill();
              ctx.shadowBlur = 0;
              ctx.fillStyle = '#083344';
              ctx.font = 'bold 13px system-ui, sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('💧', cx, cy + 1);
            } else if (cell.kind === 'outlet') {
              const col = cell.wet ? '#22c55e' : '#334155';
              ctx.fillStyle = col;
              ctx.shadowColor = cell.wet ? '#4ade80' : 'transparent';
              ctx.shadowBlur = cell.wet ? 16 : 0;
              ctx.beginPath(); ctx.arc(cx, cy, 11, 0, Math.PI * 2); ctx.fill();
              ctx.shadowBlur = 0;
              ctx.strokeStyle = cell.wet ? '#fff' : '#64748b';
              ctx.lineWidth = 2;
              ctx.stroke();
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
        ctx.fillText(`SCORE ${score}`, 18, 34);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`LEVEL ${level}/6 · ${outletsWet}/${outletsTotal} WET`, W / 2, 34);
        ctx.textAlign = 'right';
        ctx.fillStyle = moves >= maxMoves - 3 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`TURNS ${moves}/${maxMoves}`, W - 18, 34);
        if (celebrate > 0) {
          ctx.textAlign = 'center';
          ctx.fillStyle = '#22d3ee';
          ctx.font = 'bold 22px system-ui, sans-serif';
          ctx.fillText('ALL FLOWING!', W / 2, OY - 8);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#134e4a';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Wet: ${outletsWet}/${outletsTotal} Turns: ${moves}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('PRISM PLUMBER', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Tap pipes to rotate · flow 💧 to every green outlet before turns run out', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Dry Spell — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${outletsWet}/${outletsTotal} wet · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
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
