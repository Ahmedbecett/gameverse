import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Quantum Fall — original GameVerse Studio puzzle game.
   Falling-block stacker with 7-bag randomizer, SRS-lite wall kicks, hold queue,
   ghost piece, hard/soft drop scoring, line-clear combos and level curve.
   Defensive canvas/fx checks preserve headless unit-test compatibility. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

const COLS = 10;
const ROWS = 20;
const CELL = 18;
const OX = 168; // board origin x (leaves right panel for queue/hold)
const OY = 42;

type Mat = number[][];
type Piece = { m: Mat; x: number; y: number; kind: number };

const SHAPES: Mat[] = [
  [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], // I
  [[1, 1], [1, 1]],                                           // O
  [[0, 1, 0], [1, 1, 1], [0, 0, 0]],                         // T
  [[0, 1, 1], [1, 1, 0], [0, 0, 0]],                         // S
  [[1, 1, 0], [0, 1, 1], [0, 0, 0]],                         // Z
  [[1, 0, 0], [1, 1, 1], [0, 0, 0]],                         // J
  [[0, 0, 1], [1, 1, 1], [0, 0, 0]]                          // L
];
const COLORS = ['#22d3ee', '#facc15', '#a855f7', '#34d399', '#f43f5e', '#3b82f6', '#fb923c'];
const KICKS: [number, number][] = [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1], [-1, -1], [1, -1]];

const rotate = (m: Mat): Mat => m[0].map((_, i) => m.map((row) => row[i]).reverse());

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let board: number[][] = [];
    let cur: Piece | null = null;
    let holdKind = -1;
    let holdUsed = false;
    let bag: number[] = [];
    let nextQueue: number[] = [];
    let score = 0, best = bestScore.get('quantum-fall');
    let lines = 0, level = 1, combo = -1;
    let dropTimer = 0, clearTimer = 0, clearRows: number[] = [];
    let paused = false, ended = false, elapsed = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const emptyBoard = () => Array.from({ length: ROWS }, () => Array<number>(COLS).fill(0));
    const refillBag = () => {
      bag = [0, 1, 2, 3, 4, 5, 6];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
    };
    const nextKind = (): number => {
      if (!bag.length) refillBag();
      return bag.pop()!;
    };
    const fillQueue = () => { while (nextQueue.length < 3) nextQueue.push(nextKind()); };

    const cellsOf = (p: Piece): Pt[] => {
      const out: Pt[] = [];
      for (let y = 0; y < p.m.length; y++)
        for (let x = 0; x < p.m[y].length; x++)
          if (p.m[y][x]) out.push({ x: p.x + x, y: p.y + y });
      return out;
    };
    type Pt = { x: number; y: number };

    const fits = (m: Mat, px: number, py: number): boolean => {
      for (let y = 0; y < m.length; y++)
        for (let x = 0; x < m[y].length; x++)
          if (m[y][x]) {
            const bx = px + x, by = py + y;
            if (bx < 0 || bx >= COLS || by >= ROWS) return false;
            if (by >= 0 && board[by][bx]) return false;
          }
      return true;
    };

    const spawn = (): boolean => {
      fillQueue();
      const kind = nextQueue.shift()!;
      fillQueue();
      const m = SHAPES[kind].map((r) => [...r]);
      const p: Piece = { m, x: (COLS >> 1) - (m[0].length >> 1), y: kind === 0 ? -1 : 0, kind };
      holdUsed = false;
      if (!fits(p.m, p.x, p.y)) return false;
      cur = p;
      return true;
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 40 + Math.random() * 140;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: 0.5, col });
      }
      if (particles.length > 220) particles.splice(0, particles.length - 220);
    };

    const lockPiece = () => {
      if (!cur) return;
      let topOut = false;
      for (const c of cellsOf(cur)) {
        if (c.y < 0) { topOut = true; continue; }
        board[c.y][c.x] = cur.kind + 1;
      }
      audio.beep(220, 0.05, 'square', 0.035);
      // find full rows
      clearRows = [];
      for (let y = 0; y < ROWS; y++) if (board[y].every((v) => v)) clearRows.push(y);
      if (clearRows.length) {
        clearTimer = 0.32;
        const n = clearRows.length;
        combo++;
        const gain = [0, 100, 300, 500, 800][n] * level + Math.max(0, combo) * 50 * level;
        score += gain;
        lines += n;
        const newLevel = Math.floor(lines / 10) + 1;
        if (newLevel > level) { level = newLevel; audio.chord([440, 660, 880], 0.14, 'triangle', 0.045); }
        if (score > best) { best = score; bestScore.submit('quantum-fall', score); }
        audio.beep(400 + n * 140, 0.12, 'triangle', 0.05, 900);
        hooks.onScore(score);
        for (const y of clearRows)
          for (let x = 0; x < COLS; x++)
            burst(OX + x * CELL + CELL / 2, OY + y * CELL + CELL / 2, COLORS[(board[y][x] - 1) % 7] ?? '#fff', 3);
      } else {
        combo = -1;
      }
      if (topOut) {
        ended = true;
        audio.chord([300, 220, 140], 0.22, 'sawtooth', 0.05);
        if (score > best) { best = score; bestScore.submit('quantum-fall', score); }
        hooks.onEnd(score);
        cur = null;
        return;
      }
      cur = null;
      if (clearTimer === 0 && !spawn()) {
        ended = true;
        audio.chord([300, 220, 140], 0.22, 'sawtooth', 0.05);
        if (score > best) { best = score; bestScore.submit('quantum-fall', score); }
        hooks.onEnd(score);
      }
    };

    const clearFullRows = () => {
      for (const y of clearRows.sort((a, b) => a - b)) {
        board.splice(y, 1);
        board.unshift(Array<number>(COLS).fill(0));
      }
      clearRows = [];
      clearTimer = 0;
      if (!ended && !cur && !spawn()) {
        ended = true;
        audio.chord([300, 220, 140], 0.22, 'sawtooth', 0.05);
        hooks.onEnd(score);
      }
    };

    const move = (dx: number, dy: number): boolean => {
      if (!cur || clearTimer > 0) return false;
      if (fits(cur.m, cur.x + dx, cur.y + dy)) {
        cur.x += dx;
        cur.y += dy;
        if (dx !== 0) audio.beep(180, 0.02, 'square', 0.02);
        return true;
      }
      return false;
    };

    const hardDrop = () => {
      if (!cur || clearTimer > 0) return;
      let dist = 0;
      while (fits(cur.m, cur.x, cur.y + 1)) { cur.y++; dist++; }
      score += dist * 2;
      hooks.onScore(score);
      audio.beep(120, 0.08, 'sawtooth', 0.05, 60);
      lockPiece();
    };

    const softStep = () => {
      if (!cur) return;
      if (!move(0, 1)) lockPiece();
      else { score += 1; hooks.onScore(score); }
    };

    const rotateCur = (cw = true) => {
      if (!cur || clearTimer > 0) return;
      let m = rotate(cur.m);
      if (!cw) for (let i = 0; i < 3; i++) m = rotate(m);
      for (const [kx, ky] of KICKS) {
        if (fits(m, cur.x + kx, cur.y + ky)) {
          cur.m = m;
          cur.x += kx;
          cur.y += ky;
          audio.beep(320, 0.04, 'triangle', 0.03);
          return;
        }
      }
    };

    const hold = () => {
      if (!cur || holdUsed || clearTimer > 0) return;
      const kind = cur.kind;
      if (holdKind < 0) {
        holdKind = kind;
        cur = null;
        if (!spawn()) { ended = true; hooks.onEnd(score); }
      } else {
        const swap = holdKind;
        holdKind = kind;
        const m = SHAPES[swap].map((r) => [...r]);
        cur = { m, x: (COLS >> 1) - (m[0].length >> 1), y: swap === 0 ? -1 : 0, kind: swap };
        if (!fits(cur.m, cur.x, cur.y)) { ended = true; hooks.onEnd(score); }
      }
      holdUsed = true;
      audio.beep(500, 0.06, 'sine', 0.035);
    };

    const ghostY = (): number => {
      if (!cur) return 0;
      let y = cur.y;
      while (fits(cur.m, cur.x, y + 1)) y++;
      return y;
    };

    const gravityInterval = () => Math.max(0.06, 0.85 - (level - 1) * 0.07);

    const reset = () => {
      board = emptyBoard();
      cur = null;
      holdKind = -1;
      holdUsed = false;
      bag = [];
      nextQueue = [];
      score = 0; lines = 0; level = 1; combo = -1;
      dropTimer = 0; clearTimer = 0; clearRows = [];
      paused = false; ended = false; elapsed = 0;
      particles = [];
      spawn();
      hooks.onScore(0);
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      if (!down) return;
      const k = e.key;
      if (ended) {
        if (k === 'Enter' || k === ' ') reset();
        return;
      }
      if (k === 'p' || k === 'P') { paused = !paused; return; }
      if (paused) return;
      if (k === 'ArrowLeft' || k === 'a') move(-1, 0);
      else if (k === 'ArrowRight' || k === 'd') move(1, 0);
      else if (k === 'ArrowDown' || k === 's') softStep();
      else if (k === 'ArrowUp' || k === 'w' || k === 'x') rotateCur(true);
      else if (k === 'z' || 'Z' === k) rotateCur(false);
      else if (k === ' ') hardDrop();
      else if (k === 'c' || k === 'C' || k === 'Shift') hold();
      if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' '].includes(k)) e.preventDefault?.();
    };

    const pointer = (e: PointerEvent) => {
      audio.unlock();
      if (e.type === 'pointerdown' && ended) { reset(); return; }
      if (paused || ended || !cur) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || W);
      const py = ((e.clientY - rect.top) * H) / (rect.height || H);
      if (py < OY) return;
      const rel = px - OX;
      if (rel < 0) move(-1, 0);
      else if (rel > COLS * CELL) move(1, 0);
      else rotateCur(true);
    };

    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', pointer);

    const loop = rafLoop((dt) => {
      if (!paused && !ended) {
        elapsed += dt;
        if (clearTimer > 0) {
          clearTimer -= dt;
          if (clearTimer <= 0) clearFullRows();
        } else if (cur) {
          dropTimer += dt;
          if (dropTimer >= gravityInterval()) {
            dropTimer = 0;
            if (!move(0, 1)) lockPiece();
          }
        }
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
      }

      if (rich) {
        ctx.save();
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#060a1a');
        bg.addColorStop(1, '#141033');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // board well
        ctx.fillStyle = 'rgba(9,14,32,.9)';
        ctx.fillRect(OX - 4, OY - 4, COLS * CELL + 8, ROWS * CELL + 8);
        ctx.strokeStyle = 'rgba(168,85,247,.5)';
        ctx.lineWidth = 2;
        ctx.strokeRect(OX - 4, OY - 4, COLS * CELL + 8, ROWS * CELL + 8);
        ctx.strokeStyle = 'rgba(148,163,184,.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x <= COLS; x++) { ctx.moveTo(OX + x * CELL, OY); ctx.lineTo(OX + x * CELL, OY + ROWS * CELL); }
        for (let y = 0; y <= ROWS; y++) { ctx.moveTo(OX, OY + y * CELL); ctx.lineTo(OX + COLS * CELL, OY + y * CELL); }
        ctx.stroke();

        const drawCell = (cx: number, cy: number, kind: number, alpha = 1) => {
          const col = COLORS[kind % 7];
          ctx.globalAlpha = alpha;
          ctx.fillStyle = col;
          ctx.shadowColor = col;
          ctx.shadowBlur = 8;
          ctx.fillRect(cx + 1, cy + 1, CELL - 2, CELL - 2);
          ctx.shadowBlur = 0;
          ctx.fillStyle = 'rgba(255,255,255,.28)';
          ctx.fillRect(cx + 1, cy + 1, CELL - 2, 4);
          ctx.globalAlpha = 1;
        };

        // settled blocks
        const flashing = clearTimer > 0 && Math.floor(clearTimer * 20) % 2 === 0;
        for (let y = 0; y < ROWS; y++)
          for (let x = 0; x < COLS; x++)
            if (board[y][x]) {
              if (clearRows.includes(y) && flashing) {
                ctx.fillStyle = '#fff';
                ctx.fillRect(OX + x * CELL + 1, OY + y * CELL + 1, CELL - 2, CELL - 2);
              } else drawCell(OX + x * CELL, OY + y * CELL, board[y][x] - 1);
            }

        // ghost + current piece
        if (cur) {
          const gy = ghostY();
          for (const c of cellsOf({ ...cur, y: gy }))
            if (c.y >= 0) {
              ctx.strokeStyle = 'rgba(255,255,255,.3)';
              ctx.strokeRect(OX + c.x * CELL + 2, OY + c.y * CELL + 2, CELL - 4, CELL - 4);
            }
          for (const c of cellsOf(cur))
            if (c.y >= 0) drawCell(OX + c.x * CELL, OY + c.y * CELL, cur.kind);
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.5);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        // right panel: NEXT
        const px = OX + COLS * CELL + 36;
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('NEXT', px, OY + 14);
        nextQueue.slice(0, 3).forEach((kind, i) => {
          const m = SHAPES[kind];
          const oy = OY + 30 + i * 74;
          for (let y = 0; y < m.length; y++)
            for (let x = 0; x < m[y].length; x++)
              if (m[y][x]) {
                ctx.fillStyle = COLORS[kind];
                ctx.shadowColor = COLORS[kind];
                ctx.shadowBlur = 6;
                ctx.fillRect(px + x * 15, oy + y * 15, 13, 13);
                ctx.shadowBlur = 0;
              }
        });
        // HOLD
        ctx.fillStyle = '#94a3b8';
        ctx.fillText('HOLD', px, OY + 268);
        if (holdKind >= 0) {
          const m = SHAPES[holdKind];
          ctx.globalAlpha = holdUsed ? 0.4 : 1;
          for (let y = 0; y < m.length; y++)
            for (let x = 0; x < m[y].length; x++)
              if (m[y][x]) {
                ctx.fillStyle = COLORS[holdKind];
                ctx.fillRect(px + x * 15, OY + 284 + y * 15, 13, 13);
              }
          ctx.globalAlpha = 1;
        }
        // stats
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText(`SCORE`, px, OY + 356);
        ctx.fillStyle = '#22d3ee';
        ctx.font = '800 20px system-ui, sans-serif';
        ctx.fillText(String(score), px, OY + 380);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 12px system-ui, sans-serif';
        ctx.fillText(`LINES ${lines}`, px, OY + 404);
        ctx.fillText(`LEVEL ${level}`, px, OY + 422);
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(CREDIT, W - 12, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#080e24';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '20px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score}  Lines: ${lines}`, 20, 30);
        for (let y = 0; y < ROWS; y++)
          for (let x = 0; x < COLS; x++)
            if (board[y][x]) { ctx.fillStyle = '#38bdf8'; ctx.fillRect(OX + x * CELL, OY + y * CELL, CELL, CELL); }
      }

      if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.74)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Game Over — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Tap or press Enter / Restart to play again' : 'Press P or Pause to resume', W / 2, H / 2 + 26);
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
        if (!down || paused || ended) return;
        if (action === 'left') move(-1, 0);
        else if (action === 'right') move(1, 0);
        else if (action === 'jump') rotateCur(true);
      }
    };
  }
};
export default engine;
