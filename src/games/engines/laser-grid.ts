import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Laser Grid — original GameVerse Studio rotation puzzle.
   Rotate cells to route a laser beam to the receiver; limited moves, escalating boards.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Piece = 'empty' | 'straight' | 'corner' | 'block' | 'source' | 'target';

const COLS = 7;
const ROWS = 7;
const CELL = 52;
const OX = (W - COLS * CELL) / 2;
const OY = 84;

// rotation state 0..3 = 0/90/180/270 CW
const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let grid: { type: Piece; rot: number }[][] = [];
    let src = { x: 0, y: 0, dir: 1 }; // dir: 0N 1E 2S 3W
    let tgt = { x: COLS - 1, y: ROWS - 1 };
    let lit: { x: number; y: number }[] = [];
    let solved = false;
    let moves = 0, maxMoves = 30, score = 0, best = bestScore.get('laser-grid');
    let level = 1, scrambles = 8;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, flashT = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // N E S W

    // which exits a piece connects in local rot=0, then rotate
    const exits = (type: Piece, rot: number): number[] => {
      const base: number[] =
        type === 'straight' ? [1, 3] :
        type === 'corner' ? [0, 1] :
        type === 'source' ? [1] :
        type === 'target' ? [1, 3] :
        type === 'block' ? [] :
        [];
      return base.map((d) => (d + rot) % 4);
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

    const trace = () => {
      lit = [];
      let x = src.x, y = src.y;
      let dir = src.dir;
      const seen = new Set<string>();
      for (let step = 0; step < COLS * ROWS * 2; step++) {
        const key = `${x},${y},${dir}`;
        if (seen.has(key)) break;
        seen.add(key);
        if (x < 0 || y < 0 || x >= COLS || y >= ROWS) break;
        lit.push({ x, y });
        const cell = grid[y][x];
        const ex = exits(cell.type, cell.rot);
        // must have entry opposite of dir (beam coming from dir side means entered through opposite)
        const entry = (dir + 2) % 4;
        if (!ex.includes(entry) && cell.type !== 'source') break;
        // choose exit other than entry
        const out = ex.find((d) => d !== entry);
        if (out === undefined) {
          // source with one exit: use its only
          if (cell.type === 'source' && ex.length) {
            dir = ex[0];
          } else break;
        } else dir = out;
        const nx = x + DIRS[dir][0];
        const ny = y + DIRS[dir][1];
        if (nx === tgt.x && ny === tgt.y) {
          lit.push({ x: nx, y: ny });
          return true;
        }
        x = nx; y = ny;
      }
      return false;
    };

    const buildLevel = (lv: number) => {
      grid = Array.from({ length: ROWS }, () =>
        Array.from({ length: COLS }, () => ({ type: 'empty' as Piece, rot: 0 })));
      src = { x: 0, y: (Math.random() * ROWS) | 0, dir: 1 };
      tgt = { x: COLS - 1, y: (Math.random() * ROWS) | 0, rot: 0 } as typeof tgt;
      grid[src.y][src.x] = { type: 'source', rot: 0 };
      // source faces east (rot 0 for source base [1])
      grid[tgt.y][tgt.x] = { type: 'target', rot: 0 };

      // fill path-ish with straights and corners
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++) {
          if ((x === src.x && y === src.y) || (x === tgt.x && y === tgt.y)) continue;
          const r = Math.random();
          if (r < 0.35) grid[y][x] = { type: 'straight', rot: (Math.random() * 4) | 0 };
          else if (r < 0.6) grid[y][x] = { type: 'corner', rot: (Math.random() * 4) | 0 };
          else if (r < 0.68) grid[y][x] = { type: 'block', rot: 0 };
          else grid[y][x] = { type: 'empty', rot: 0 };
        }

      // scramble: rotate pieces
      scrambles = 6 + lv * 2;
      maxMoves = Math.max(18, 34 - lv);
      moves = 0;
      solved = false;

      // ensure a solvable-ish path by writing one then scrambling
      // simple L path from source to target
      let x = src.x, y = src.y;
      const path: { x: number; y: number; type: Piece; rot: number }[] = [];
      // horizontal to mid then vertical then horizontal
      const midY = tgt.y;
      while (x < COLS - 1) {
        x++;
        if (x === COLS - 1 && y === midY) break;
        path.push({ x, y, type: x === COLS - 1 ? 'target' : 'straight', rot: 1 }); // horizontal
      }
      while (y !== midY) {
        const dy = midY > y ? 1 : -1;
        y += dy;
        path.push({ x, y, type: 'corner', rot: dy > 0 ? 0 : 3 });
      }
      // rewrite grid cells along path
      for (const p of path) {
        if (p.x === src.x && p.y === src.y) continue;
        if (p.x === tgt.x && p.y === tgt.y) {
          grid[p.y][p.x] = { type: 'target', rot: 1 };
          continue;
        }
        grid[p.y][p.x] = { type: p.type, rot: p.rot };
      }
      // force source exit east along path start
      if (src.x < COLS - 1) {
        grid[src.y][src.x + 1] = { type: 'straight', rot: 1 };
      }

      // scramble rotations of path + random
      for (let i = 0; i < scrambles; i++) {
        const rx = (Math.random() * COLS) | 0;
        const ry = (Math.random() * ROWS) | 0;
        const c = grid[ry][rx];
        if (c.type === 'straight' || c.type === 'corner') c.rot = (c.rot + 1 + ((Math.random() * 3) | 0)) % 4;
      }
      // also scramble path pieces
      for (const p of path) {
        if (Math.random() < 0.7 && grid[p.y][p.x].type !== 'block') {
          grid[p.y][p.x].rot = (grid[p.y][p.x].rot + 1 + ((Math.random() * 3) | 0)) % 4;
        }
      }
      lit = [];
    };

    const reset = () => {
      level = 1; score = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; flashT = 0;
      particles = [];
      buildLevel(1);
      hooks.onScore(0);
    };

    const onWin = () => {
      solved = true;
      const pts = 50 * level + Math.max(0, maxMoves - moves) * 10;
      score += pts;
      flashT = 0.6;
      audio.chord([523, 659, 784, 1047], 0.14, 'triangle', 0.05);
      burst(OX + tgt.x * CELL + CELL / 2, OY + tgt.y * CELL + CELL / 2, '#22d3ee', 24);
      hooks.onScore(score);
      if (score > best) { best = score; bestScore.submit('laser-grid', score); }
      if (level >= 8) {
        ended = true;
        hooks.onEnd(score);
      } else {
        setTimeout(() => {
          if (!ended && !paused) {
            level++;
            buildLevel(level);
            hooks.onScore(score);
          }
        }, 700);
      }
    };

    const onPointer = (e: PointerEvent) => {
      if (e.type !== 'pointerdown') return;
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused || solved) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || W);
      const py = ((e.clientY - rect.top) * H) / (rect.height || H);
      const c = Math.floor((px - OX) / CELL);
      const r = Math.floor((py - OY) / CELL);
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return;
      const cell = grid[r][c];
      if (cell.type === 'empty' || cell.type === 'block' || cell.type === 'source') return;
      cell.rot = (cell.rot + 1) % 4;
      moves++;
      audio.beep(400 + (moves % 5) * 40, 0.05, 'triangle', 0.035);
      if (trace()) onWin();
      else if (moves >= maxMoves) {
        ended = true;
        audio.chord([330, 262, 196], 0.18, 'sawtooth', 0.05);
        if (score > best) { best = score; bestScore.submit('laser-grid', score); }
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
      if (e.key === 'r') { buildLevel(level); hooks.onScore(score); }
    };
    canvas.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (flashT > 0) flashT -= dt;
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0a0614');
        bg.addColorStop(1, '#141033');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        const isLit = (x: number, y: number) => lit.some((l) => l.x === x && l.y === y);

        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++) {
            const cell = grid[r][c];
            const x = OX + c * CELL;
            const y = OY + r * CELL;
            const litHere = isLit(c, r);
            ctx.fillStyle = litHere ? 'rgba(34,211,238,.12)' : 'rgba(15,23,42,.7)';
            ctx.fillRect(x, y, CELL, CELL);
            ctx.strokeStyle = 'rgba(148,163,184,.25)';
            ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);

            const cx = x + CELL / 2, cy = y + CELL / 2;
            if (cell.type === 'empty') continue;

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate((cell.rot * Math.PI) / 2);

            if (cell.type === 'block') {
              ctx.fillStyle = '#334155';
              ctx.fillRect(-18, -18, 36, 36);
              ctx.strokeStyle = '#64748b';
              ctx.strokeRect(-18, -18, 36, 36);
            } else if (cell.type === 'source') {
              ctx.fillStyle = '#fde047';
              ctx.shadowColor = '#facc15';
              ctx.shadowBlur = 14;
              ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
              ctx.shadowBlur = 0;
              ctx.fillStyle = '#0f172a';
              ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
            } else if (cell.type === 'target') {
              const col = solved || litHere ? '#22d3ee' : '#64748b';
              ctx.strokeStyle = col;
              ctx.lineWidth = 4;
              ctx.shadowColor = col;
              ctx.shadowBlur = litHere ? 16 : 0;
              ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.stroke();
              ctx.shadowBlur = 0;
              ctx.fillStyle = col;
              ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
            } else if (cell.type === 'straight') {
              ctx.strokeStyle = litHere ? '#22d3ee' : '#94a3b8';
              ctx.lineWidth = 6;
              ctx.lineCap = 'round';
              if (litHere) { ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 12; }
              ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(20, 0); ctx.stroke();
              ctx.shadowBlur = 0;
            } else if (cell.type === 'corner') {
              ctx.strokeStyle = litHere ? '#22d3ee' : '#94a3b8';
              ctx.lineWidth = 6;
              ctx.lineCap = 'round';
              if (litHere) { ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 12; }
              ctx.beginPath();
              ctx.moveTo(-20, 0);
              ctx.lineTo(0, 0);
              ctx.lineTo(0, -20);
              ctx.stroke();
              ctx.shadowBlur = 0;
            }
            ctx.restore();
          }

        // beam segments
        if (lit.length > 1) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 3;
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          lit.forEach((l, i) => {
            const lx = OX + l.x * CELL + CELL / 2;
            const ly = OY + l.y * CELL + CELL / 2;
            if (i) ctx.lineTo(lx, ly);
            else ctx.moveTo(lx, ly);
          });
          ctx.stroke();
          ctx.shadowBlur = 0;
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
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`LEVEL ${level}/8`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = moves >= maxMoves - 3 ? '#f43f5e' : '#fde047';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText(`MOVES ${moves}/${maxMoves}`, W - 18, 32);
        if (solved) {
          ctx.textAlign = 'center';
          ctx.fillStyle = '#22d3ee';
          ctx.font = 'bold 22px system-ui, sans-serif';
          ctx.fillText('BEAM CONNECTED!', W / 2, 64);
        }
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
        ctx.fillText('LASER GRID', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Tap mirrors to rotate · route yellow beam to the cyan receiver', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Run Over — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Space / Restart to refract again' : 'Press P or Pause to resume', W / 2, H / 2 + 26);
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
