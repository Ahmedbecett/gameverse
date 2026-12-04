import { setupCanvas, rafLoop, W, H, type EngineModule, type EngineHandle } from '../engine-types';
import { audio, bestScore, rr, glowText, plainText, Particles, starField, drawStars, overlayPanel, CREDIT } from '../fx';

/* Block Nova — Original 8x8 Block Blast Puzzle by GameVerse Studio (Ahmed Becetti).
   Drag or click-place 3 polyomino blocks onto an 8x8 neon grid. Full rows & columns
   vaporize simultaneously with multi-line combo multipliers and streak bonuses! */

const N = 8;
const CELL = 44;
const BOARD_PX = N * CELL;
const BX = 64;
const BY = Math.round((H - BOARD_PX) / 2) + 8;

const SHAPES: number[][][] = [
  [[0, 0]],
  [[0, 0], [0, 1]],
  [[0, 0], [1, 0]],
  [[0, 0], [0, 1], [0, 2]],
  [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [0, 1], [0, 2], [0, 3]],
  [[0, 0], [1, 0], [2, 0], [3, 0]],
  [[0, 0], [0, 1], [1, 0], [1, 1]],
  [[0, 0], [0, 1], [1, 0]],
  [[0, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [1, 1]],
  [[0, 1], [1, 0], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [2, 1]],
  [[0, 1], [1, 1], [2, 0], [2, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 1]],
  [[0, 1], [1, 0], [1, 1], [1, 2]],
  [[0, 0], [0, 1], [1, 1], [1, 2]],
  [[0, 1], [0, 2], [1, 0], [1, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]]
];

const COLORS: [string, string][] = [
  ['#38bdf8', '#0369a1'],
  ['#a855f7', '#6b21a8'],
  ['#f43f5e', '#9f1239'],
  ['#10b981', '#065f46'],
  ['#f59e0b', '#92400e'],
  ['#ec4899', '#9d174d']
];

type Piece = { cells: number[][]; col: number; used: boolean; rows: number; cols: number };

const engine: EngineModule = {
  start(canvas, hooks): EngineHandle {
    const ctx = setupCanvas(canvas);
    const P = new Particles();
    const stars = starField(4421, 50, W, H);

    let board: number[][] = [];
    let tray: Piece[] = [];
    let score = 0;
    let streak = 0;
    let best = bestScore.get('block-nova');
    let selected = 0;
    let dragging: { idx: number; px: number; py: number } | null = null;
    let hoverCell: { r: number; c: number } | null = null;
    let floats: { x: number; y: number; txt: string; col: string; life: number }[] = [];
    let paused = false;
    let ended = false;
    let time = 0;

    const makePiece = (): Piece => {
      const cells = SHAPES[(Math.random() * SHAPES.length) | 0];
      let mr = 0, mc = 0;
      for (const [r, c] of cells) { if (r > mr) mr = r; if (c > mc) mc = c; }
      return { cells, col: (Math.random() * COLORS.length) | 0, used: false, rows: mr + 1, cols: mc + 1 };
    };

    const refillTray = () => {
      tray = [makePiece(), makePiece(), makePiece()];
      selected = 0;
    };

    const canPlace = (p: Piece, r0: number, c0: number): boolean => {
      for (const [dr, dc] of p.cells) {
        const r = r0 + dr, c = c0 + dc;
        if (r < 0 || r >= N || c < 0 || c >= N || board[r][c] >= 0) return false;
      }
      return true;
    };

    const anyValidMove = (): boolean => {
      for (const p of tray) {
        if (p.used) continue;
        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            if (canPlace(p, r, c)) return true;
          }
        }
      }
      return false;
    };

    const reset = () => {
      board = Array.from({ length: N }, () => Array.from({ length: N }, () => -1));
      score = 0;
      streak = 0;
      paused = false;
      ended = false;
      dragging = null;
      hoverCell = null;
      floats = [];
      refillTray();
      hooks.onScore(0);
    };

    const traySlotCenter = (idx: number) => ({
      x: 565,
      y: 132 + idx * 114
    });

    const placePiece = (idx: number, r0: number, c0: number) => {
      const p = tray[idx];
      if (!p || p.used || !canPlace(p, r0, c0)) return false;
      for (const [dr, dc] of p.cells) {
        board[r0 + dr][c0 + dc] = p.col;
      }
      p.used = true;
      let pts = p.cells.length * 10;

      // Check full rows and columns simultaneously
      const fullRows: number[] = [];
      const fullCols: number[] = [];
      for (let r = 0; r < N; r++) {
        if (board[r].every((v) => v >= 0)) fullRows.push(r);
      }
      for (let c = 0; c < N; c++) {
        let ok = true;
        for (let r = 0; r < N; r++) if (board[r][c] < 0) { ok = false; break; }
        if (ok) fullCols.push(c);
      }

      const lines = fullRows.length + fullCols.length;
      if (lines > 0) {
        streak++;
        const cleared = new Set<string>();
        for (const r of fullRows) for (let c = 0; c < N; c++) cleared.add(`${r},${c}`);
        for (const c of fullCols) for (let r = 0; r < N; r++) cleared.add(`${r},${c}`);
        cleared.forEach((key) => {
          const [rs, cs] = key.split(',');
          const r = Number(rs), c = Number(cs);
          const colIdx = board[r][c];
          P.burst(BX + c * CELL + CELL / 2, BY + r * CELL + CELL / 2, 9, COLORS[colIdx >= 0 ? colIdx : 0], 170, 240, 3.2);
          board[r][c] = -1;
        });
        const lineBonus = lines * lines * 100 + (streak > 1 ? streak * 50 : 0);
        pts += lineBonus;
        floats.push({
          x: BX + BOARD_PX / 2,
          y: BY + BOARD_PX / 2,
          txt: lines > 1 ? `${lines}x NOVA CLEAR! +${pts}` : (streak > 1 ? `STREAK x${streak}! +${pts}` : `LINE CLEAR +${pts}`),
          col: '#fde047',
          life: 1.05
        });
        audio.chord([523, 659, 784, lines > 1 ? 1046 : 880], 0.16, 'triangle', 0.045);
      } else {
        streak = 0;
        audio.beep(340, 0.06, 'triangle', 0.035, 460);
      }

      // Check full board clear bonus
      if (board.every((row) => row.every((v) => v < 0))) {
        pts += 500;
        floats.push({ x: BX + BOARD_PX / 2, y: BY + BOARD_PX / 2 - 36, txt: 'PERFECT GRID! +500', col: '#38bdf8', life: 1.2 });
      }

      score += pts;
      if (score > best) { best = score; bestScore.submit('block-nova', score); }
      hooks.onScore(score);

      if (tray.every((t) => t.used)) {
        refillTray();
      } else {
        const nextUnused = tray.findIndex((t) => !t.used);
        if (nextUnused >= 0) selected = nextUnused;
      }

      if (!anyValidMove()) {
        ended = true;
        audio.chord([250, 190, 140], 0.24, 'sawtooth', 0.045);
        hooks.onEnd(score);
      }
      return true;
    };

    const canvasCoords = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        px: ((e.clientX - rect.left) * W) / (rect.width || W),
        py: ((e.clientY - rect.top) * H) / (rect.height || H)
      };
    };

    const gridTargetFor = (p: Piece, px: number, py: number, liftY = 0) => {
      const topX = px - (p.cols * CELL) / 2;
      const topY = py - liftY - (p.rows * CELL) / 2;
      const c0 = Math.round((topX - BX) / CELL);
      const r0 = Math.round((topY - BY) / CELL);
      if (r0 >= -1 && r0 < N && c0 >= -1 && c0 < N) return { r: r0, c: c0 };
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (paused) return;
      const { px, py } = canvasCoords(e);

      // Check if user tapped/grabbed one of the 3 tray pieces
      for (let i = 0; i < tray.length; i++) {
        if (tray[i].used) continue;
        const sc = traySlotCenter(i);
        if (Math.abs(px - sc.x) < 95 && Math.abs(py - sc.y) < 52) {
          selected = i;
          dragging = { idx: i, px, py };
          audio.beep(420, 0.04, 'sine', 0.03);
          return;
        }
      }

      // Or click directly on board to place currently selected piece
      const p = tray[selected];
      if (p && !p.used && px >= BX && px <= BX + BOARD_PX && py >= BY && py <= BY + BOARD_PX) {
        const c0 = Math.floor((px - BX) / CELL);
        const r0 = Math.floor((py - BY) / CELL);
        if (!placePiece(selected, r0, c0)) {
          // Also try centering piece around click
          const centered = gridTargetFor(p, px, py, 0);
          if (!centered || !placePiece(selected, centered.r, centered.c)) {
            audio.beep(160, 0.07, 'sawtooth', 0.03);
          }
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (ended || paused) return;
      const { px, py } = canvasCoords(e);
      if (dragging) {
        dragging.px = px;
        dragging.py = py;
        const p = tray[dragging.idx];
        const lift = e.pointerType === 'touch' ? 48 : 0;
        hoverCell = gridTargetFor(p, px, py, lift);
      } else {
        const p = tray[selected];
        if (p && !p.used && px >= BX && px <= BX + BOARD_PX && py >= BY && py <= BY + BOARD_PX) {
          hoverCell = { r: Math.floor((py - BY) / CELL), c: Math.floor((px - BX) / CELL) };
        } else {
          hoverCell = null;
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      const { idx } = dragging;
      const { px, py } = canvasCoords(e);
      const p = tray[idx];
      const lift = e.pointerType === 'touch' ? 48 : 0;
      const target = gridTargetFor(p, px, py, lift);
      if (target) placePiece(idx, target.r, target.c);
      dragging = null;
      hoverCell = null;
    };

    const onKey = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (e.key === 'p' || e.key === 'P') paused = !paused;
      if (e.key === '1' || e.key === '2' || e.key === '3') {
        const idx = Number(e.key) - 1;
        if (tray[idx] && !tray[idx].used) selected = idx;
      }
      if (ended && (e.key === 'Enter' || e.key === ' ')) reset();
    };

    window.addEventListener('keydown', onKey);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);

    reset();

    const drawTile = (x: number, y: number, size: number, colIdx: number, alpha = 1) => {
      const [hi, lo] = COLORS[colIdx % COLORS.length];
      ctx.save();
      ctx.globalAlpha = alpha;
      const g = ctx.createLinearGradient(x, y, x + size, y + size);
      g.addColorStop(0, hi);
      g.addColorStop(1, lo);
      ctx.shadowColor = hi;
      ctx.shadowBlur = 8;
      ctx.fillStyle = g;
      rr(ctx, x + 2, y + 2, size - 4, size - 4, 7);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      rr(ctx, x + 5, y + 5, size - 10, (size - 10) * 0.36, 4);
      ctx.fill();
      ctx.restore();
    };

    const loop = rafLoop((dt) => {
      time += dt;
      if (!paused) {
        P.update(dt);
        for (const fl of floats) { fl.y -= 32 * dt; fl.life -= dt; }
        floats = floats.filter((fl) => fl.life > 0);
      }

      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#060919');
      bg.addColorStop(0.55, '#110d2e');
      bg.addColorStop(1, '#081226');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      drawStars(ctx, stars, time, 0.55);

      // Header HUD
      glowText(ctx, 'BLOCK NOVA', BX + BOARD_PX / 2, 26, 22, '#38bdf8', 14);
      plainText(ctx, `SCORE ${score}`, 500, 28, 17, '#f8fafc', 'left', 800);
      plainText(ctx, `BEST ${best}`, 740, 28, 14, '#fde047', 'right', 700);

      // 8x8 Board
      overlayPanel(ctx, BX - 8, BY - 8, BOARD_PX + 16, BOARD_PX + 16);
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const x = BX + c * CELL;
          const y = BY + r * CELL;
          ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(15,23,42,0.88)' : 'rgba(30,41,59,0.72)';
          rr(ctx, x + 2, y + 2, CELL - 4, CELL - 4, 6);
          ctx.fill();
          if (board[r][c] >= 0) drawTile(x, y, CELL, board[r][c]);
        }
      }

      // Ghost placement preview
      const activeIdx = dragging ? dragging.idx : selected;
      const activePiece = tray[activeIdx];
      if (activePiece && !activePiece.used && hoverCell) {
        const valid = canPlace(activePiece, hoverCell.r, hoverCell.c);
        for (const [dr, dc] of activePiece.cells) {
          const r = hoverCell.r + dr, c = hoverCell.c + dc;
          if (r >= 0 && r < N && c >= 0 && c < N) {
            if (valid) {
              drawTile(BX + c * CELL, BY + r * CELL, CELL, activePiece.col, 0.42);
            } else {
              ctx.fillStyle = 'rgba(244,63,94,0.28)';
              rr(ctx, BX + c * CELL + 3, BY + r * CELL + 3, CELL - 6, CELL - 6, 6);
              ctx.fill();
            }
          }
        }
      }

      // Right Tray Panel
      overlayPanel(ctx, 456, 62, 290, 356);
      plainText(ctx, 'DRAG OR CLICK BLOCKS', 601, 82, 12, '#94a3b8', 'center', 700);

      for (let i = 0; i < tray.length; i++) {
        const p = tray[i];
        const sc = traySlotCenter(i);
        if (!p.used && (!dragging || dragging.idx !== i)) {
          const isSel = selected === i;
          if (isSel) {
            ctx.strokeStyle = 'rgba(56,189,248,0.65)';
            ctx.lineWidth = 1.5;
            rr(ctx, sc.x - 96, sc.y - 46, 192, 92, 12);
            ctx.stroke();
          }
          const tSize = Math.min(26, Math.floor(80 / Math.max(p.rows, p.cols)));
          const ox = sc.x - (p.cols * tSize) / 2;
          const oy = sc.y - (p.rows * tSize) / 2;
          for (const [dr, dc] of p.cells) {
            drawTile(ox + dc * tSize, oy + dr * tSize, tSize, p.col, canAnyOnBoard(p, board) ? 1 : 0.35);
          }
        }
      }

      // Dragged piece following pointer
      if (dragging) {
        const p = tray[dragging.idx];
        const ox = dragging.px - (p.cols * CELL) / 2;
        const oy = dragging.py - (p.rows * CELL) / 2;
        for (const [dr, dc] of p.cells) {
          drawTile(ox + dc * CELL, oy + dr * CELL, CELL, p.col, 0.92);
        }
      }

      P.draw(ctx);
      for (const fl of floats) glowText(ctx, fl.txt, fl.x, fl.y, 17, fl.col, 14);
      plainText(ctx, CREDIT, W - 14, H - 10, 10, 'rgba(148,163,184,0.5)', 'right', 500);

      if (paused || ended) {
        overlayPanel(ctx, W / 2 - 190, H / 2 - 76, 380, 152);
        glowText(ctx, ended ? 'NO MOVES LEFT' : 'PAUSED', W / 2, H / 2 - 22, 28, ended ? '#f43f5e' : '#38bdf8');
        plainText(ctx, ended ? `Score: ${score} · Best: ${best}` : 'Press P or Pause to resume', W / 2, H / 2 + 12, 15, '#fde047');
        if (ended) plainText(ctx, 'Click / Tap or Restart for a fresh grid', W / 2, H / 2 + 42, 13, '#cbd5e1');
      }
    });

    function canAnyOnBoard(p: Piece, b: number[][]): boolean {
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          let ok = true;
          for (const [dr, dc] of p.cells) {
            if (r + dr >= N || c + dc >= N || b[r + dr][c + dc] >= 0) { ok = false; break; }
          }
          if (ok) return true;
        }
      }
      return false;
    }

    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', onKey);
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
      },
      pause() { paused = !paused; }
    };
  }
};

export default engine;
