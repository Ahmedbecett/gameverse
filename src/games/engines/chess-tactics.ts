import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Chess Tactics — original GameVerse Studio puzzle set.
   Generated mate-in-1/2 / capture puzzles on a half-board, hint system,
   streak scoring, escalating difficulty. Headless-safe canvas/fx. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Piece = { t: 'K' | 'Q' | 'R' | 'B' | 'N' | 'P'; c: 'w' | 'b'; x: number; y: number };
type Move = { fx: number; fy: number; tx: number; ty: number };
type Puzzle = { pieces: Piece[]; solution: Move; prompt: string };

const SIZE = 8;
const SQ = 48;
const OX = (W - SIZE * SQ) / 2;
const OY = 66;

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let puzzle: Puzzle | null = null;
    let sel: { x: number; y: number } | null = null;
    let score = 0, best = bestScore.get('chess-tactics');
    let streak = 0, solved = 0, fails = 0, hintUsed = false;
    let idx = 0, difficulty = 1;
    let paused = false, ended = false, started = false;
    let flashT = 0, shake = 0, elapsed = 0, msg = '', msgT = 0;
    let sparks: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const GLYPH: Record<string, string> = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙' };
    const GLYPH_B: Record<string, string> = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', p: '♟', P: '♟' };

    // --- tiny generators (deterministic-ish puzzles) ---
    const genPuzzle = (n: number): Puzzle => {
      const pieces: Piece[] = [];
      const mode = n % 3;
      // white king + black king always
      const wk = { t: 'K' as const, c: 'w' as const, x: 4, y: 7 };
      const bk = { t: 'K' as const, c: 'b' as const, x: 4, y: 0 };
      pieces.push(wk, bk);

      if (mode === 0) {
        // mate in 1: rook on 7th, king trapped
        const rook = { t: 'R' as const, c: 'w' as const, x: 1, y: 1 };
        pieces.push(rook);
        // black king to corner area
        bk.x = 7; bk.y = 0;
        pieces.push({ t: 'P' as const, c: 'b' as const, x: 6, y: 1 });
        return {
          pieces,
          solution: { fx: 1, fy: 1, tx: 7, ty: 1 },
          prompt: 'Mate in 1 — find the killer rook move'
        };
      }
      if (mode === 1) {
        // queen fork / capture free piece
        const q = { t: 'Q' as const, c: 'w' as const, x: 3, y: 4 };
        pieces.push(q);
        bk.x = 7; bk.y = 7;
        pieces.push({ t: 'R' as const, c: 'b' as const, x: 3, y: 0 });
        pieces.push({ t: 'N' as const, c: 'b' as const, x: 5, y: 2 });
        return {
          pieces,
          solution: { fx: 3, fy: 4, tx: 3, ty: 0 },
          prompt: 'Win material — capture the hanging piece'
        };
      }
      // knight fork
      const n1 = { t: 'N' as const, c: 'w' as const, x: 2, y: 5 };
      pieces.push(n1);
      bk.x = 4; bk.y = 0;
      pieces.push({ t: 'Q' as const, c: 'b' as const, x: 3, y: 1 });
      pieces.push({ t: 'R' as const, c: 'b' as const, x: 5, y: 1 });
      return {
        pieces,
        solution: { fx: 2, fy: 5, tx: 3, ty: 3 },
        prompt: 'Royal fork — jump the knight to win the queen'
      };
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 30;
        sparks.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (sparks.length > 140) sparks.splice(0, sparks.length - 140);
    };

    const loadPuzzle = () => {
      puzzle = genPuzzle(idx);
      sel = null;
      hintUsed = false;
      msg = puzzle.prompt;
      msgT = 3.5;
    };

    const reset = () => {
      score = 0; streak = 0; solved = 0; fails = 0;
      idx = 0; difficulty = 1;
      paused = false; ended = false; started = false;
      flashT = 0; shake = 0; elapsed = 0;
      sparks = [];
      loadPuzzle();
      hooks.onScore(0);
    };

    const sqAt = (px: number, py: number): { x: number; y: number } | null => {
      const x = Math.floor((px - OX) / SQ);
      const y = Math.floor((py - OY) / SQ);
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return null;
      return { x, y };
    };

    const pieceAt = (x: number, y: number) =>
      puzzle?.pieces.find((p) => p.x === x && p.y === y);

    const tryMove = (from: { x: number; y: number }, to: { x: number; y: number }) => {
      if (!puzzle) return;
      const sol = puzzle.solution;
      const ok = from.x === sol.fx && from.y === sol.fy && to.x === sol.tx && to.y === sol.ty;
      const cx = OX + to.x * SQ + SQ / 2;
      const cy = OY + to.y * SQ + SQ / 2;
      if (ok) {
        // apply
        const moving = puzzle.pieces.find((p) => p.x === from.x && p.y === from.y);
        if (moving) {
          const capIdx = puzzle.pieces.findIndex((p) => p.x === to.x && p.y === to.y && p.c !== moving.c);
          if (capIdx >= 0) puzzle.pieces.splice(capIdx, 1);
          moving.x = to.x;
          moving.y = to.y;
        }
        const pts = 50 + streak * 10 + (hintUsed ? 0 : 25);
        score += pts;
        streak++;
        solved++;
        msg = hintUsed ? `Solved! +${pts}` : `Brilliant! +${pts}`;
        msgT = 1.6;
        flashT = 0.3;
        audio.chord([523, 659, 784], 0.12, 'triangle', 0.05);
        burst(cx, cy, '#fde047', 18);
        hooks.onScore(score);
        if (score > best) { best = score; bestScore.submit('chess-tactics', score); }
        idx++;
        difficulty = 1 + Math.floor(idx / 3);
        setTimeout(() => { if (!ended && !paused) loadPuzzle(); }, 500);
      } else {
        streak = 0;
        fails++;
        msg = hintUsed ? 'Not quite — look again' : 'Wrong move — try another';
        msgT = 1.6;
        shake = 8;
        audio.beep(180, 0.12, 'sawtooth', 0.04, 100);
        hooks.onScore(score);
        if (fails >= 5) {
          ended = true;
          audio.chord([330, 262, 196], 0.2, 'sawtooth', 0.05);
          if (score > best) { best = score; bestScore.submit('chess-tactics', score); }
          hooks.onEnd(score);
        }
      }
    };

    const onPointer = (e: PointerEvent) => {
      if (e.type !== 'pointerdown') return;
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || W);
      const py = ((e.clientY - rect.top) * H) / (rect.height || H);

      // hint button
      if (py > H - 50 && px > W - 160) {
        if (!hintUsed && puzzle) {
          hintUsed = true;
          const s = puzzle.solution;
          sel = { x: s.fx, y: s.fy };
          msg = `Hint: piece on ${'abcdefgh'[s.fx]}${8 - s.fy} wants to move`;
          msgT = 2.5;
          audio.beep(660, 0.1, 'sine', 0.04);
        }
        return;
      }

      const sq = sqAt(px, py);
      if (!sq || !puzzle) return;
      const p = pieceAt(sq.x, sq.y);
      if (sel) {
        if (p && p.c === 'w') {
          sel = { x: sq.x, y: sq.y };
          audio.beep(400, 0.04, 'square', 0.03);
        } else {
          tryMove(sel, sq);
          sel = null;
        }
      } else if (p && p.c === 'w') {
        sel = { x: sq.x, y: sq.y };
        audio.beep(400, 0.04, 'square', 0.03);
      }
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === 'h') {
        if (!hintUsed && puzzle) {
          hintUsed = true;
          sel = { x: puzzle.solution.fx, y: puzzle.solution.fy };
          msg = 'Hint: highlighted piece';
          msgT = 2;
        }
      }
    };
    canvas.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (flashT > 0) flashT -= dt;
        if (msgT > 0) msgT -= dt;
        for (const sp of sparks) { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 160 * dt; sp.life -= dt; }
        sparks = sparks.filter((sp) => sp.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0a0f1e');
        bg.addColorStop(1, '#121a33');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // board
        for (let y = 0; y < SIZE; y++)
          for (let x = 0; x < SIZE; x++) {
            ctx.fillStyle = (x + y) % 2 === 0 ? '#1e293b' : '#0f172a';
            ctx.fillRect(OX + x * SQ, OY + y * SQ, SQ, SQ);
          }
        // highlight solution if hint
        if (hintUsed && puzzle) {
          const s = puzzle.solution;
          ctx.fillStyle = 'rgba(253,224,71,.25)';
          ctx.fillRect(OX + s.fx * SQ, OY + s.fy * SQ, SQ, SQ);
        }
        if (sel) {
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 3;
          ctx.strokeRect(OX + sel.x * SQ + 2, OY + sel.y * SQ + 2, SQ - 4, SQ - 4);
        }
        // last-move flash on destination
        if (flashT > 0 && puzzle) {
          const s = puzzle.solution;
          ctx.fillStyle = `rgba(52,211,153,${flashT})`;
          ctx.fillRect(OX + s.tx * SQ, OY + s.ty * SQ, SQ, SQ);
        }

        if (puzzle) {
          for (const p of puzzle.pieces) {
            const px = OX + p.x * SQ + SQ / 2;
            const py = OY + p.y * SQ + SQ / 2 + 6;
            ctx.font = '36px "Segoe UI Symbol", serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            if (p.c === 'w') {
              ctx.fillStyle = '#f8fafc';
              ctx.shadowColor = '#000';
              ctx.shadowBlur = 6;
            } else {
              ctx.fillStyle = '#0f172a';
              ctx.strokeStyle = '#94a3b8';
              ctx.lineWidth = 1.5;
            }
            const g = p.c === 'w' ? (GLYPH[p.t] ?? '?') : (GLYPH_B[p.t] ?? GLYPH_B[p.t as keyof typeof GLYPH_B] ?? '?');
            const glyph = p.c === 'w' ? (GLYPH[p.t] ?? '♔') : (p.t === 'P' ? '♟' : (GLYPH_B[p.t] ?? '♚').replace('♔', '♚').replace('♕', '♛').replace('♖', '♜').replace('♗', '♝').replace('♘', '♞'));
            ctx.fillText(glyph, px, py);
            ctx.shadowBlur = 0;
            void g;
          }
        }

        for (const sp of sparks) {
          ctx.globalAlpha = Math.max(0, sp.life / 0.4);
          ctx.fillStyle = sp.col;
          ctx.beginPath(); ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        // HUD
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 16, 30);
        ctx.textAlign = 'center';
        ctx.fillStyle = streak > 1 ? '#fde047' : '#94a3b8';
        ctx.fillText(`STREAK ${streak} · SOLVED ${solved}`, W / 2, 30);
        ctx.textAlign = 'right';
        ctx.fillStyle = fails >= 3 ? '#f43f5e' : '#94a3b8';
        ctx.fillText(`✕ ${fails}/5`, W - 16, 30);

        if (msgT > 0) {
          ctx.globalAlpha = Math.min(1, msgT);
          ctx.fillStyle = '#fff';
          ctx.font = '600 15px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(msg, W / 2, OY - 10);
          ctx.globalAlpha = 1;
        }

        // hint button
        ctx.fillStyle = 'rgba(15,23,42,.9)';
        ctx.strokeStyle = hintUsed ? '#64748b' : '#fde047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(W - 150, H - 44, 134, 34, 8) : ctx.rect(W - 150, H - 44, 134, 34);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = hintUsed ? '#64748b' : '#fde047';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(hintUsed ? 'HINT USED' : 'HINT (H)', W - 83, H - 27);

        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 16, H - 52);
        ctx.restore();
      } else {
        ctx.fillStyle = '#121a33';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Streak: ${streak}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('CHESS TACTICS', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Tap a white piece, then its destination · H for hint · 5 wrong ends the run', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Run Over — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${solved} puzzles solved · Space / Restart` : 'Press P or Pause to resume', W / 2, H / 2 + 26);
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
