import { setupCanvas, rafLoop, W, H, type EngineModule, type EngineHandle } from '../engine-types';
import { audio, bestScore, rr, glowText, plainText, Particles, overlayPanel, CREDIT } from '../fx';

/* Royal Gambit — Original Smart Chess vs AI by GameVerse Studio (Ahmed Becetti).
   Full legal chess rules (check/checkmate/stalemate filtering, castling, en-passant,
   queen promotion) + Alpha-Beta Minimax AI with piece-square evaluation and 3 selectable
   difficulty tiers (Club, Master, Grandmaster). */

type Color = 'w' | 'b';
type Kind = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
type Piece = { c: Color; k: Kind };
type Board = (Piece | null)[][];
type Move = { fr: number; fc: number; tr: number; tc: number; castle?: 'K' | 'Q'; ep?: boolean; promo?: Kind };
type State = {
  b: Board;
  turn: Color;
  castle: { wK: boolean; wQ: boolean; bK: boolean; bQ: boolean };
  ep: { r: number; c: number } | null;
};

const CELL = 46;
const BOARD_PX = 8 * CELL;
const BX = 56;
const BY = Math.round((H - BOARD_PX) / 2) + 6;

const VAL: Record<Kind, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
const GLYPH: Record<Color, Record<Kind, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
};

// Center-control bonus table (0..7 x 0..7 from White's perspective, row 0 = rank 8)
const PST_CENTER = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-10, 5, 12, 16, 16, 12, 5, -10],
  [-5, 8, 16, 24, 24, 16, 8, -5],
  [-5, 8, 16, 24, 24, 16, 8, -5],
  [-10, 5, 12, 16, 16, 12, 5, -10],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20]
];

function cloneState(s: State): State {
  return {
    b: s.b.map((row) => row.map((p) => (p ? { c: p.c, k: p.k } : null))),
    turn: s.turn,
    castle: { ...s.castle },
    ep: s.ep ? { ...s.ep } : null
  };
}

function initialState(): State {
  const back: Kind[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  const b: Board = Array.from({ length: 8 }, () => Array.from({ length: 8 }, () => null));
  for (let c = 0; c < 8; c++) {
    b[0][c] = { c: 'b', k: back[c] };
    b[1][c] = { c: 'b', k: 'p' };
    b[6][c] = { c: 'w', k: 'p' };
    b[7][c] = { c: 'w', k: back[c] };
  }
  return { b, turn: 'w', castle: { wK: true, wQ: true, bK: true, bQ: true }, ep: null };
}

function inBounds(r: number, c: number) { return r >= 0 && r < 8 && c >= 0 && c < 8; }

function isSquareAttacked(b: Board, r: number, c: number, by: Color): boolean {
  // Pawn attacks
  const pr = by === 'w' ? r + 1 : r - 1;
  for (const dc of [-1, 1]) {
    if (inBounds(pr, c + dc)) {
      const p = b[pr][c + dc];
      if (p && p.c === by && p.k === 'p') return true;
    }
  }
  // Knights
  for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
    if (inBounds(r + dr, c + dc)) {
      const p = b[r + dr][c + dc];
      if (p && p.c === by && p.k === 'n') return true;
    }
  }
  // King
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    if (inBounds(r + dr, c + dc)) {
      const p = b[r + dr][c + dc];
      if (p && p.c === by && p.k === 'k') return true;
    }
  }
  // Rook / Queen lines
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    let nr = r + dr, nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = b[nr][nc];
      if (p) { if (p.c === by && (p.k === 'r' || p.k === 'q')) return true; break; }
      nr += dr; nc += dc;
    }
  }
  // Bishop / Queen diagonals
  for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    let nr = r + dr, nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = b[nr][nc];
      if (p) { if (p.c === by && (p.k === 'b' || p.k === 'q')) return true; break; }
      nr += dr; nc += dc;
    }
  }
  return false;
}

function inCheck(b: Board, col: Color): boolean {
  const opp: Color = col === 'w' ? 'b' : 'w';
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = b[r][c];
    if (p && p.c === col && p.k === 'k') return isSquareAttacked(b, r, c, opp);
  }
  return false;
}

function applyMove(s: State, m: Move): State {
  const ns = cloneState(s);
  const p = ns.b[m.fr][m.fc]!;
  ns.b[m.fr][m.fc] = null;
  if (m.ep) ns.b[m.fr][m.tc] = null;
  ns.b[m.tr][m.tc] = m.promo ? { c: p.c, k: m.promo } : p;
  if (m.castle === 'K') {
    ns.b[m.tr][5] = ns.b[m.tr][7];
    ns.b[m.tr][7] = null;
  } else if (m.castle === 'Q') {
    ns.b[m.tr][3] = ns.b[m.tr][0];
    ns.b[m.tr][0] = null;
  }
  if (p.k === 'k') {
    if (p.c === 'w') { ns.castle.wK = false; ns.castle.wQ = false; }
    else { ns.castle.bK = false; ns.castle.bQ = false; }
  }
  if (m.fr === 7 && m.fc === 0 || m.tr === 7 && m.tc === 0) ns.castle.wQ = false;
  if (m.fr === 7 && m.fc === 7 || m.tr === 7 && m.tc === 7) ns.castle.wK = false;
  if (m.fr === 0 && m.fc === 0 || m.tr === 0 && m.tc === 0) ns.castle.bQ = false;
  if (m.fr === 0 && m.fc === 7 || m.tr === 0 && m.tc === 7) ns.castle.bK = false;

  ns.ep = p.k === 'p' && Math.abs(m.tr - m.fr) === 2 ? { r: (m.fr + m.tr) >> 1, c: m.fc } : null;
  ns.turn = s.turn === 'w' ? 'b' : 'w';
  return ns;
}

function generateLegalMoves(s: State): Move[] {
  const pseudo: Move[] = [];
  const col = s.turn;
  const opp: Color = col === 'w' ? 'b' : 'w';

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = s.b[r][c];
      if (!p || p.c !== col) continue;
      if (p.k === 'p') {
        const dir = col === 'w' ? -1 : 1;
        const startR = col === 'w' ? 6 : 1;
        const promoR = col === 'w' ? 0 : 7;
        if (inBounds(r + dir, c) && !s.b[r + dir][c]) {
          pseudo.push({ fr: r, fc: c, tr: r + dir, tc: c, promo: r + dir === promoR ? 'q' : undefined });
          if (r === startR && !s.b[r + dir * 2][c]) pseudo.push({ fr: r, fc: c, tr: r + dir * 2, tc: c });
        }
        for (const dc of [-1, 1]) {
          const nr = r + dir, nc = c + dc;
          if (!inBounds(nr, nc)) continue;
          const t = s.b[nr][nc];
          if (t && t.c === opp) pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, promo: nr === promoR ? 'q' : undefined });
          else if (s.ep && s.ep.r === nr && s.ep.c === nc) pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, ep: true });
        }
      } else if (p.k === 'n') {
        for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
          const nr = r + dr, nc = c + dc;
          if (inBounds(nr, nc) && s.b[nr][nc]?.c !== col) pseudo.push({ fr: r, fc: c, tr: nr, tc: nc });
        }
      } else if (p.k === 'k') {
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          const nr = r + dr, nc = c + dc;
          if (inBounds(nr, nc) && s.b[nr][nc]?.c !== col) pseudo.push({ fr: r, fc: c, tr: nr, tc: nc });
        }
        // Castling
        const kr = col === 'w' ? 7 : 0;
        if (r === kr && c === 4 && !inCheck(s.b, col)) {
          const canK = col === 'w' ? s.castle.wK : s.castle.bK;
          const canQ = col === 'w' ? s.castle.wQ : s.castle.bQ;
          if (canK && !s.b[kr][5] && !s.b[kr][6] && !isSquareAttacked(s.b, kr, 5, opp) && !isSquareAttacked(s.b, kr, 6, opp)) {
            pseudo.push({ fr: kr, fc: 4, tr: kr, tc: 6, castle: 'K' });
          }
          if (canQ && !s.b[kr][1] && !s.b[kr][2] && !s.b[kr][3] && !isSquareAttacked(s.b, kr, 3, opp) && !isSquareAttacked(s.b, kr, 2, opp)) {
            pseudo.push({ fr: kr, fc: 4, tr: kr, tc: 2, castle: 'Q' });
          }
        }
      } else {
        const dirs = p.k === 'r' ? [[-1, 0], [1, 0], [0, -1], [0, 1]] : p.k === 'b' ? [[-1, -1], [-1, 1], [1, -1], [1, 1]] : [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
        for (const [dr, dc] of dirs) {
          let nr = r + dr, nc = c + dc;
          while (inBounds(nr, nc)) {
            const t = s.b[nr][nc];
            if (!t) pseudo.push({ fr: r, fc: c, tr: nr, tc: nc });
            else { if (t.c === opp) pseudo.push({ fr: r, fc: c, tr: nr, tc: nc }); break; }
            nr += dr; nc += dc;
          }
        }
      }
    }
  }
  return pseudo.filter((m) => !inCheck(applyMove(s, m).b, col));
}

function evaluate(s: State): number {
  let sc = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = s.b[r][c];
      if (!p) continue;
      let v = VAL[p.k] + (p.k !== 'k' ? PST_CENTER[r][c] : 0);
      if (p.k === 'p') v += (p.c === 'w' ? (6 - r) : (r - 1)) * 9;
      sc += p.c === 'b' ? v : -v; // positive favors Black AI
    }
  }
  return sc;
}

function minimax(s: State, depth: number, alpha: number, beta: number, maximizing: boolean): number {
  const moves = generateLegalMoves(s);
  if (moves.length === 0) {
    if (inCheck(s.b, s.turn)) return maximizing ? -99000 - depth * 100 : 99000 + depth * 100;
    return 0;
  }
  if (depth === 0) return evaluate(s);

  // Move ordering: captures first for much faster pruning
  moves.sort((a, b) => (s.b[b.tr][b.tc] ? VAL[s.b[b.tr][b.tc]!.k] : 0) - (s.b[a.tr][a.tc] ? VAL[s.b[a.tr][a.tc]!.k] : 0));

  if (maximizing) {
    let best = -Infinity;
    for (const m of moves) {
      const val = minimax(applyMove(s, m), depth - 1, alpha, beta, false);
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of moves) {
      const val = minimax(applyMove(s, m), depth - 1, alpha, beta, true);
      if (val < best) best = val;
      if (val < beta) beta = val;
      if (beta <= alpha) break;
    }
    return best;
  }
}

const engine: EngineModule = {
  start(canvas, hooks): EngineHandle {
    const ctx = setupCanvas(canvas);
    const P = new Particles();
    let state = initialState();
    let legal: Move[] = [];
    let selected: { r: number; c: number } | null = null;
    let lastMove: Move | null = null;
    let difficulty: 1 | 2 | 3 = 2;
    let score = 0;
    let best = bestScore.get('royal-gambit');
    let statusText = 'Your Turn (White)';
    let aiTimer = 0;
    let paused = false;
    let ended = false;
    let history: State[] = [];

    const reset = () => {
      state = initialState();
      legal = generateLegalMoves(state);
      selected = null;
      lastMove = null;
      score = 0;
      aiTimer = 0;
      paused = false;
      ended = false;
      history = [];
      statusText = 'Your Turn (White)';
      hooks.onScore(0);
    };

    const checkOutcome = () => {
      legal = generateLegalMoves(state);
      if (legal.length === 0) {
        ended = true;
        if (inCheck(state.b, state.turn)) {
          if (state.turn === 'b') {
            const bonus = difficulty * 1000;
            score += bonus;
            if (score > best) { best = score; bestScore.submit('royal-gambit', score); }
            hooks.onScore(score);
            statusText = `CHECKMATE! You Win (+${bonus})`;
            audio.chord([523, 659, 784, 1046], 0.25, 'triangle', 0.05);
          } else {
            statusText = 'Checkmate — AI Wins';
            audio.chord([260, 196, 146], 0.25, 'sawtooth', 0.045);
          }
        } else {
          score += 250;
          hooks.onScore(score);
          statusText = 'Stalemate — Draw (+250)';
        }
        hooks.onEnd(score);
        return true;
      }
      if (inCheck(state.b, state.turn)) {
        statusText = state.turn === 'w' ? 'CHECK! Defend your King' : 'AI is in Check...';
      } else {
        statusText = state.turn === 'w' ? 'Your Turn (White)' : 'AI Thinking...';
      }
      return false;
    };

    const executePlayerMove = (m: Move) => {
      history.push(cloneState(state));
      const cap = state.b[m.tr][m.tc];
      if (cap) {
        const pts = Math.round(VAL[cap.k] / 5) * difficulty;
        score += pts;
        if (score > best) { best = score; bestScore.submit('royal-gambit', score); }
        hooks.onScore(score);
        P.burst(BX + m.tc * CELL + CELL / 2, BY + m.tr * CELL + CELL / 2, 14, ['#fde047', '#38bdf8', '#a855f7'], 150, 220, 3);
        audio.beep(540, 0.09, 'triangle', 0.045, 760);
      } else {
        audio.beep(380, 0.05, 'sine', 0.035, 440);
      }
      state = applyMove(state, m);
      lastMove = m;
      selected = null;
      if (!checkOutcome()) {
        aiTimer = 0.28;
      }
    };

    const runAiTurn = () => {
      const moves = generateLegalMoves(state);
      if (!moves.length) return;
      const depth = difficulty === 1 ? 1 : difficulty === 2 ? 2 : 3;
      let bestVal = -Infinity;
      let candidates: Move[] = [];
      for (const m of moves) {
        const v = minimax(applyMove(state, m), depth - 1, -Infinity, Infinity, false) + (difficulty === 1 ? (Math.random() - 0.5) * 65 : (Math.random() - 0.5) * 8);
        if (v > bestVal + 1) { bestVal = v; candidates = [m]; }
        else if (Math.abs(v - bestVal) <= 1) candidates.push(m);
      }
      const pick = candidates[(Math.random() * candidates.length) | 0] ?? moves[0];
      const cap = state.b[pick.tr][pick.tc];
      state = applyMove(state, pick);
      lastMove = pick;
      if (cap) {
        P.burst(BX + pick.tc * CELL + CELL / 2, BY + pick.tr * CELL + CELL / 2, 12, ['#f43f5e', '#fb923c'], 140, 220, 3);
        audio.beep(240, 0.09, 'sawtooth', 0.04, 180);
      } else {
        audio.beep(310, 0.05, 'sine', 0.03);
      }
      checkOutcome();
    };

    const onPointerDown = (e: PointerEvent) => {
      audio.unlock();
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || W);
      const py = ((e.clientY - rect.top) * H) / (rect.height || H);

      // Check UI buttons on right sidebar
      if (px >= 468 && px <= 752) {
        // Difficulty buttons
        if (py >= 198 && py <= 234) {
          if (px < 560) difficulty = 1;
          else if (px < 656) difficulty = 2;
          else difficulty = 3;
          audio.beep(480, 0.05, 'sine', 0.03);
          return;
        }
        // Undo button
        if (py >= 254 && py <= 292 && px <= 604 && history.length > 0 && state.turn === 'w' && !ended) {
          state = history.pop()!;
          legal = generateLegalMoves(state);
          selected = null;
          statusText = 'Move Undone — Your Turn';
          audio.beep(340, 0.06, 'sine', 0.03);
          return;
        }
        // New Game button
        if (py >= 254 && py <= 292 && px >= 614) {
          reset();
          return;
        }
      }

      if (ended) { reset(); return; }
      if (paused || state.turn !== 'w') return;

      if (px >= BX && px < BX + BOARD_PX && py >= BY && py < BY + BOARD_PX) {
        const c = Math.floor((px - BX) / CELL);
        const r = Math.floor((py - BY) / CELL);
        if (selected) {
          const mv = legal.find((m) => m.fr === selected!.r && m.fc === selected!.c && m.tr === r && m.tc === c);
          if (mv) { executePlayerMove(mv); return; }
        }
        const p = state.b[r][c];
        if (p && p.c === 'w') {
          selected = { r, c };
          audio.beep(440, 0.03, 'sine', 0.025);
        } else {
          selected = null;
        }
      }
    };

    const onKey = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (e.key === 'p' || e.key === 'P') paused = !paused;
      if (e.key === 'u' || e.key === 'U') {
        if (history.length > 0 && state.turn === 'w' && !ended) {
          state = history.pop()!;
          legal = generateLegalMoves(state);
          selected = null;
        }
      }
    };

    window.addEventListener('keydown', onKey);
    canvas.addEventListener('pointerdown', onPointerDown);
    reset();

    const loop = rafLoop((dt) => {
      if (!paused) {
        P.update(dt);
        if (!ended && state.turn === 'b' && aiTimer > 0) {
          aiTimer -= dt;
          if (aiTimer <= 0) runAiTurn();
        }
      }

      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#070918');
      bg.addColorStop(0.55, '#13102e');
      bg.addColorStop(1, '#070d1f');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Chessboard Frame
      overlayPanel(ctx, BX - 12, BY - 12, BOARD_PX + 24, BOARD_PX + 24);

      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const x = BX + c * CELL;
          const y = BY + r * CELL;
          const light = (r + c) % 2 === 0;
          ctx.fillStyle = light ? '#cbd5e1' : '#334155';
          ctx.fillRect(x, y, CELL, CELL);

          if (lastMove && ((lastMove.fr === r && lastMove.fc === c) || (lastMove.tr === r && lastMove.tc === c))) {
            ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
            ctx.fillRect(x, y, CELL, CELL);
          }
          if (selected && selected.r === r && selected.c === c) {
            ctx.fillStyle = 'rgba(56, 189, 248, 0.48)';
            ctx.fillRect(x, y, CELL, CELL);
          }
          const p = state.b[r][c];
          if (p && p.k === 'k' && inCheck(state.b, p.c)) {
            ctx.fillStyle = 'rgba(244, 63, 94, 0.58)';
            ctx.fillRect(x, y, CELL, CELL);
          }
        }
      }

      // Legal move indicators
      if (selected && state.turn === 'w') {
        for (const m of legal) {
          if (m.fr !== selected.r || m.fc !== selected.c) continue;
          const cx = BX + m.tc * CELL + CELL / 2;
          const cy = BY + m.tr * CELL + CELL / 2;
          ctx.save();
          if (state.b[m.tr][m.tc] || m.ep) {
            ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(cx, cy, CELL * 0.4, 0, Math.PI * 2); ctx.stroke();
          } else {
            ctx.fillStyle = 'rgba(16, 185, 129, 0.78)';
            ctx.beginPath(); ctx.arc(cx, cy, 6.5, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }
      }

      // Pieces
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = state.b[r][c];
          if (!p) continue;
          const cx = BX + c * CELL + CELL / 2;
          const cy = BY + r * CELL + CELL / 2 + 2;
          ctx.save();
          ctx.font = '34px serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 3;
          ctx.strokeStyle = p.c === 'w' ? '#0f172a' : '#e2e8f0';
          ctx.strokeText(GLYPH[p.c][p.k], cx, cy);
          ctx.fillStyle = p.c === 'w' ? '#f8fafc' : '#090d16';
          ctx.fillText(GLYPH[p.c][p.k], cx, cy);
          ctx.restore();
        }
      }

      // Right Command Panel
      overlayPanel(ctx, 456, 36, 312, 378);
      glowText(ctx, 'ROYAL GAMBIT', 612, 68, 22, '#a855f7', 14);
      plainText(ctx, statusText, 612, 102, 13, ended ? '#fde047' : '#38bdf8', 'center', 700);

      plainText(ctx, `SCORE: ${score}`, 535, 144, 16, '#f8fafc', 'center', 800);
      plainText(ctx, `BEST: ${best}`, 690, 144, 14, '#fde047', 'center', 700);

      plainText(ctx, 'AI STRENGTH', 612, 182, 11, '#94a3b8', 'center', 700);
      const tiers: [1 | 2 | 3, string][] = [[1, 'CLUB'], [2, 'MASTER'], [3, 'GM']];
      tiers.forEach(([lv, label], idx) => {
        const bx = 468 + idx * 96;
        ctx.fillStyle = difficulty === lv ? '#7c3aed' : 'rgba(30,41,59,0.85)';
        rr(ctx, bx, 198, 88, 34, 8);
        ctx.fill();
        plainText(ctx, label, bx + 44, 215, 12, '#f8fafc', 'center', 800);
      });

      // Undo & Reset buttons
      ctx.fillStyle = history.length > 0 && !ended ? 'rgba(14,165,233,0.28)' : 'rgba(30,41,59,0.5)';
      rr(ctx, 468, 254, 136, 36, 8);
      ctx.fill();
      plainText(ctx, '↶ UNDO [U]', 536, 272, 12, '#e2e8f0', 'center', 700);

      ctx.fillStyle = 'rgba(16,185,129,0.28)';
      rr(ctx, 614, 254, 138, 36, 8);
      ctx.fill();
      plainText(ctx, '↻ NEW MATCH', 683, 272, 12, '#e2e8f0', 'center', 700);

      plainText(ctx, 'Full FIDE rules: Castling,', 612, 326, 11, '#94a3b8', 'center', 500);
      plainText(ctx, 'En-Passant & Auto-Queen.', 612, 344, 11, '#94a3b8', 'center', 500);
      plainText(ctx, 'Higher AI = Bigger Score Multiplier!', 612, 372, 11, '#fde047', 'center', 600);

      P.draw(ctx);
      plainText(ctx, CREDIT, W - 14, H - 10, 10, 'rgba(148,163,184,0.5)', 'right', 500);

      if (paused) {
        overlayPanel(ctx, W / 2 - 160, H / 2 - 60, 320, 120);
        glowText(ctx, 'PAUSED', W / 2, H / 2 - 14, 28, '#38bdf8');
        plainText(ctx, 'Press P or Pause to resume', W / 2, H / 2 + 22, 14, '#cbd5e1');
      }
    });

    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', onKey);
        canvas.removeEventListener('pointerdown', onPointerDown);
      },
      pause() { paused = !paused; }
    };
  }
};

export default engine;
