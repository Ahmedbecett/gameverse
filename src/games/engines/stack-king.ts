import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Stack King — original GameVerse Studio block-stacking puzzle.
   Move the falling block with left/right, drop with jump. Clear lines, chase levels.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Block = { x: number; y: number; kind: number; rot: number };
type Cell = number | null;

const COLS = 10;
const ROWS = 18;
const CELL = 26;
const OX = (W - COLS * CELL) / 2;
const OY = 70;

// tetromino-like shapes (4 kinds for simplicity + variety)
const SHAPES: number[][][][] = [
  // I
  [[[0,0],[1,0],[2,0],[3,0]], [[0,0],[0,1],[0,2],[0,3]]],
  // O
  [[[0,0],[1,0],[0,1],[1,1]]],
  // L
  [[[0,0],[0,1],[0,2],[1,2]], [[0,1],[1,1],[2,1],[0,2]], [[0,0],[1,0],[1,1],[1,2]], [[0,0],[1,0],[2,0],[2,1]]],
  // T
  [[[0,0],[1,0],[2,0],[1,1]], [[0,0],[0,1],[0,2],[1,1]], [[1,0],[0,1],[1,1],[2,1]], [[1,0],[1,1],[1,2],[0,1]]],
  // S
  [[[1,0],[2,0],[0,1],[1,1]], [[0,0],[0,1],[1,1],[1,2]]],
  // Z
  [[[0,0],[1,0],[1,1],[2,1]], [[1,0],[0,1],[1,1],[0,2]]],
  // J
  [[[1,0],[1,1],[1,2],[0,2]], [[0,0],[1,0],[2,0],[0,1]], [[0,0],[1,0],[0,1],[0,2]], [[2,0],[0,1],[1,1],[2,1]]]
];

const KIND_COLORS = ['#22d3ee', '#f59e0b', '#a855f7', '#34d399', '#f43f5e', '#818cf8', '#fbbf24'];

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let board: Cell[][] = [];
    let piece: Block | null = null;
    let score = 0, best = bestScore.get('stack-king');
    let level = 1, lines = 0, dropT = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, clearT = 0;
    let clearingRows: number[] = [];
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const cellsOf = (kind: number, rot: number): [number, number][] =>
      (SHAPES[kind][rot % SHAPES[kind].length] as [number, number][]);

    const spawn = () => {
      const kind = (Math.random() * SHAPES.length) | 0;
      const rot = 0;
      const cs = cellsOf(kind, rot);
      const minX = Math.min(...cs.map((c) => c[0]));
      const maxX = Math.max(...cs.map((c) => c[0]));
      piece = {
        kind,
        rot,
        x: Math.floor((COLS - (maxX - minX + 1)) / 2) - minX,
        y: -1
      };
      // game over if collides immediately
      if (collides(piece.x, piece.y, piece.kind, piece.rot)) {
        ended = true;
        audio.chord([330, 262, 196], 0.2, 'sawtooth', 0.05);
        if (score > best) { best = score; bestScore.submit('stack-king', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
        piece = null;
      }
    };

    const collides = (px: number, py: number, kind: number, rot: number): boolean => {
      for (const [cx, cy] of cellsOf(kind, rot)) {
        const x = px + cx, y = py + cy;
        if (x < 0 || x >= COLS || y >= ROWS) return true;
        if (y >= 0 && board[y][x] !== null) return true;
      }
      return false;
    };

    const lock = () => {
      if (!piece) return;
      for (const [cx, cy] of cellsOf(piece.kind, piece.rot)) {
        const x = piece.x + cx, y = piece.y + cy;
        if (y >= 0 && y < ROWS && x >= 0 && x < COLS) board[y][x] = piece.kind;
      }
      piece = null;
      // check lines
      clearingRows = [];
      for (let y = 0; y < ROWS; y++) {
        if (board[y].every((c) => c !== null)) clearingRows.push(y);
      }
      if (clearingRows.length) {
        clearT = 0.35;
        const n = clearingRows.length;
        const pts = [0, 100, 300, 500, 800][n] * level;
        score += pts;
        lines += n;
        level = 1 + Math.floor(lines / 4);
        shake = 8;
        audio.chord([523, 659, 784], 0.1, 'triangle', 0.05);
        floats.push({ x: W / 2, y: H / 2, text: `+${pts}`, life: 0.8, col: '#fde047' });
        for (const ry of clearingRows) {
          if (rich) {
            for (let c = 0; c < COLS; c++) {
              const bx = OX + c * CELL + CELL / 2;
              const by = OY + ry * CELL + CELL / 2;
              for (let i = 0; i < 4; i++) {
                const a = (i / 4) * Math.PI * 2;
                particles.push({
                  x: bx, y: by,
                  vx: Math.cos(a) * 120, vy: Math.sin(a) * 120 - 40,
                  life: 0.45, col: KIND_COLORS[board[ry][c] ?? 0]
                });
              }
            }
          }
        }
        hooks.onScore(score);
      } else {
        audio.beep(320, 0.05, 'square', 0.03);
      }
      if (score > best) best = score;
      hooks.onScore(score);
      if (!ended) spawn();
    };

    const clearLinesNow = () => {
      for (const ry of clearingRows) {
        board.splice(ry, 1);
        board.unshift(Array(COLS).fill(null));
      }
      clearingRows = [];
      clearT = 0;
    };

    const move = (dx: number) => {
      if (!piece || paused || ended || !started || clearT > 0) return;
      if (!collides(piece.x + dx, piece.y, piece.kind, piece.rot)) {
        piece.x += dx;
        audio.beep(400, 0.03, 'sine', 0.02);
      }
    };

    const rotate = () => {
      if (!piece || paused || ended || !started || clearT > 0) return;
      const nr = (piece.rot + 1) % SHAPES[piece.kind].length;
      if (!collides(piece.x, piece.y, piece.kind, nr)) {
        piece.rot = nr;
        audio.beep(500, 0.04, 'triangle', 0.03);
      } else if (!collides(piece.x - 1, piece.y, piece.kind, nr)) {
        piece.x -= 1; piece.rot = nr;
      } else if (!collides(piece.x + 1, piece.y, piece.kind, nr)) {
        piece.x += 1; piece.rot = nr;
      }
    };

    const hardDrop = () => {
      if (!piece || paused || ended || !started || clearT > 0) return;
      let d = 0;
      while (!collides(piece.x, piece.y + 1, piece.kind, piece.rot)) {
        piece.y++;
        d++;
      }
      score += d * 2;
      audio.beep(280, 0.06, 'square', 0.04);
      lock();
    };

    const softDrop = () => {
      if (!piece || paused || ended || !started || clearT > 0) return;
      if (!collides(piece.x, piece.y + 1, piece.kind, piece.rot)) {
        piece.y++;
        score += 1;
        hooks.onScore(score);
      } else {
        lock();
      }
      dropT = 0;
    };

    const reset = () => {
      board = Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill(null));
      piece = null;
      score = 0; level = 1; lines = 0; dropT = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; clearT = 0; clearingRows = [];
      particles = []; floats = [];
      hooks.onScore(0);
      spawn();
    };

    const onKey = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === 'ArrowLeft' || e.key === 'a') { move(-1); e.preventDefault?.(); }
      if (e.key === 'ArrowRight' || e.key === 'd') { move(1); e.preventDefault?.(); }
      if (e.key === 'ArrowDown' || e.key === 's') { softDrop(); e.preventDefault?.(); }
      if (e.key === 'ArrowUp' || e.key === 'w') { rotate(); e.preventDefault?.(); }
      if (e.key === ' ' || e.key === 'Enter') { hardDrop(); e.preventDefault?.(); }
    };
    const onPointer = (e: PointerEvent) => {
      if (e.type !== 'pointerdown') return;
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      if (px < W / 3) move(-1);
      else if (px > (2 * W) / 3) move(1);
      else hardDrop();
    };
    window.addEventListener('keydown', onKey);
    canvas.addEventListener('pointerdown', onPointer);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (clearT > 0) {
          clearT -= dt;
          if (clearT <= 0) clearLinesNow();
        } else {
          dropT += dt;
          const interval = Math.max(0.12, 0.85 - (level - 1) * 0.07);
          if (dropT >= interval) {
            dropT = 0;
            if (piece && !collides(piece.x, piece.y + 1, piece.kind, piece.rot)) {
              piece.y++;
            } else if (piece) {
              lock();
            }
          }
        }
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 280 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 36 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.4);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0a0614');
        bg.addColorStop(1, '#151030');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // well
        ctx.fillStyle = 'rgba(15,23,42,.9)';
        ctx.fillRect(OX - 4, OY - 4, COLS * CELL + 8, ROWS * CELL + 8);
        ctx.strokeStyle = 'rgba(148,163,184,.3)';
        ctx.strokeRect(OX - 4, OY - 4, COLS * CELL + 8, ROWS * CELL + 8);

        for (let y = 0; y < ROWS; y++)
          for (let x = 0; x < COLS; x++) {
            const v = board[y][x];
            const px = OX + x * CELL, py = OY + y * CELL;
            if (v !== null) {
              const isClearing = clearingRows.includes(y);
              if (isClearing && Math.floor(elapsed * 20) % 2 === 0) {
                ctx.fillStyle = '#fff';
              } else {
                ctx.fillStyle = KIND_COLORS[v];
              }
              ctx.shadowColor = KIND_COLORS[v];
              ctx.shadowBlur = 6;
              ctx.fillRect(px + 1, py + 1, CELL - 2, CELL - 2);
              ctx.shadowBlur = 0;
              ctx.strokeStyle = 'rgba(15,23,42,.5)';
              ctx.strokeRect(px + 1.5, py + 1.5, CELL - 3, CELL - 3);
            } else {
              ctx.strokeStyle = 'rgba(148,163,184,.12)';
              ctx.strokeRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);
            }
          }

        // ghost + piece
        if (piece) {
          let gy = piece.y;
          while (!collides(piece.x, gy + 1, piece.kind, piece.rot)) gy++;
          ctx.globalAlpha = 0.25;
          for (const [cx, cy] of cellsOf(piece.kind, piece.rot)) {
            const x = piece.x + cx, y = gy + cy;
            if (y >= 0) {
              ctx.fillStyle = KIND_COLORS[piece.kind];
              ctx.fillRect(OX + x * CELL + 1, OY + y * CELL + 1, CELL - 2, CELL - 2);
            }
          }
          ctx.globalAlpha = 1;
          for (const [cx, cy] of cellsOf(piece.kind, piece.rot)) {
            const x = piece.x + cx, y = piece.y + cy;
            if (y >= 0) {
              ctx.fillStyle = KIND_COLORS[piece.kind];
              ctx.shadowColor = KIND_COLORS[piece.kind];
              ctx.shadowBlur = 10;
              ctx.fillRect(OX + x * CELL + 1, OY + y * CELL + 1, CELL - 2, CELL - 2);
              ctx.shadowBlur = 0;
            }
          }
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.45);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.8);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 22px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(f.text, f.x, f.y);
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 16, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.fillText(`LINES ${lines}`, W / 2, 28);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#fde047';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText(`LV ${level}`, W - 16, 32);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#151030';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Lines: ${lines} Level: ${level}`, 20, 30);
        ctx.fillStyle = '#22d3ee';
        for (let y = 0; y < ROWS; y++)
          for (let x = 0; x < COLS; x++)
            if (board[y][x] !== null) ctx.fillRect(OX + x * CELL, OY + y * CELL, CELL, CELL);
        if (piece) {
          ctx.fillStyle = KIND_COLORS[piece.kind];
          for (const [cx, cy] of cellsOf(piece.kind, piece.rot))
            if (piece.y + cy >= 0)
              ctx.fillRect(OX + (piece.x + cx) * CELL, OY + (piece.y + cy) * CELL, CELL, CELL);
        }
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('STACK KING', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('←/→ move · ↑ rotate · space drop · clear 4 lines to level up', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Toppled — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${lines} lines · Space / Restart` : 'Press P or Pause to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', onKey);
        canvas.removeEventListener('pointerdown', onPointer);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (!started) { if (action === 'jump') started = true; return; }
        if (ended) { if (action === 'jump') reset(); return; }
        if (action === 'left') move(-1);
        else if (action === 'right') move(1);
        else if (action === 'jump') rotate();
      }
    };
  }
};
export default engine;
