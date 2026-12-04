import { setupCanvas, rafLoop, W, H, type EngineModule, type EngineHandle } from '../engine-types';
import { audio, bestScore, rr, glowText, plainText, Particles, overlayPanel, CREDIT } from '../fx';

/* Solitaire Luxe — Original Klondike Solitaire by GameVerse Studio (Ahmed Becetti).
   Classic 7-column Klondike with click/tap smart auto-move OR drag-and-drop,
   4 foundation piles, unlimited stock recycle, undo, auto-complete when solved,
   and luxury velvet-emerald & gold card visuals. */

type Suit = 0 | 1 | 2 | 3; // 0 spades, 1 hearts, 2 clubs, 3 diamonds
type Card = { s: Suit; r: number; up: boolean }; // r: 1(A)..13(K)

const SUIT_SYM = ['♠', '♥', '♣', '♦'];
const RANK_LBL = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const isRed = (s: Suit) => s === 1 || s === 3;

const CW = 74;
const CH = 102;
const GAP = 24;
const LEFT = Math.round((W - (7 * CW + 6 * GAP)) / 2);
const TOP_Y = 44;
const TAB_Y = 166;

const engine: EngineModule = {
  start(canvas, hooks): EngineHandle {
    const ctx = setupCanvas(canvas);
    const P = new Particles();

    let stock: Card[] = [];
    let waste: Card[] = [];
    let found: Card[][] = [[], [], [], []];
    let tab: Card[][] = [[], [], [], [], [], [], []];
    let score = 0;
    let moves = 0;
    let best = bestScore.get('solitaire-luxe');
    let paused = false;
    let won = false;
    let drag: { from: 'waste' | number; cards: Card[]; px: number; py: number; ox: number; oy: number } | null = null;
    let history: string[] = [];

    const colX = (i: number) => LEFT + i * (CW + GAP);

    const saveSnap = () => {
      history.push(JSON.stringify({ stock, waste, found, tab, score, moves }));
      if (history.length > 30) history.shift();
    };

    const undo = () => {
      if (!history.length || won) return;
      const snap = JSON.parse(history.pop()!);
      stock = snap.stock; waste = snap.waste; found = snap.found; tab = snap.tab;
      score = Math.max(0, snap.score - 5); moves = snap.moves;
      hooks.onScore(score);
      audio.beep(330, 0.05, 'sine', 0.03);
    };

    const reset = () => {
      const deck: Card[] = [];
      for (let s = 0 as Suit; s < 4; s = (s + 1) as Suit) {
        for (let r = 1; r <= 13; r++) deck.push({ s, r, up: false });
      }
      for (let i = deck.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      tab = [[], [], [], [], [], [], []];
      for (let c = 0; c < 7; c++) {
        for (let k = 0; k <= c; k++) {
          const card = deck.pop()!;
          card.up = k === c;
          tab[c].push(card);
        }
      }
      stock = deck;
      waste = [];
      found = [[], [], [], []];
      score = 0;
      moves = 0;
      paused = false;
      won = false;
      drag = null;
      history = [];
      hooks.onScore(0);
    };

    const canOnFound = (card: Card, fIdx: number) => {
      const pile = found[fIdx];
      if (!pile.length) return card.r === 1;
      const top = pile[pile.length - 1];
      return top.s === card.s && card.r === top.r + 1;
    };

    const canOnTab = (card: Card, tIdx: number) => {
      const pile = tab[tIdx];
      if (!pile.length) return card.r === 13;
      const top = pile[pile.length - 1];
      return top.up && isRed(top.s) !== isRed(card.s) && card.r === top.r - 1;
    };

    const flipTopIfNeeded = (tIdx: number) => {
      const pile = tab[tIdx];
      if (pile.length && !pile[pile.length - 1].up) {
        pile[pile.length - 1].up = true;
        score += 15;
        hooks.onScore(score);
      }
    };

    const checkWin = () => {
      if (found.every((f) => f.length === 13) && !won) {
        won = true;
        score += 1000;
        if (score > best) { best = score; bestScore.submit('solitaire-luxe', score); }
        hooks.onScore(score);
        P.burst(W / 2, H / 2, 55, ['#fde047', '#10b981', '#38bdf8', '#f43f5e'], 260, 260, 4);
        audio.chord([523, 659, 784, 1046], 0.28, 'triangle', 0.05);
        hooks.onEnd(score);
      } else if (score > best) {
        best = score; bestScore.submit('solitaire-luxe', score);
      }
    };

    const trySmartMove = (from: 'waste' | number, cardIndex?: number): boolean => {
      if (from === 'waste') {
        if (!waste.length) return false;
        const card = waste[waste.length - 1];
        for (let f = 0; f < 4; f++) {
          if (canOnFound(card, f)) {
            saveSnap();
            waste.pop();
            found[f].push(card);
            score += 50; moves++;
            hooks.onScore(score);
            P.burst(colX(3 + f) + CW / 2, TOP_Y + CH / 2, 12, ['#fde047', '#10b981'], 140, 200, 3);
            audio.beep(660, 0.08, 'triangle', 0.04, 880);
            checkWin();
            return true;
          }
        }
        for (let t = 0; t < 7; t++) {
          if (canOnTab(card, t)) {
            saveSnap();
            waste.pop();
            tab[t].push(card);
            score += 10; moves++;
            hooks.onScore(score);
            audio.beep(420, 0.06, 'sine', 0.035);
            return true;
          }
        }
        return false;
      } else {
        const pile = tab[from];
        const idx = cardIndex ?? pile.length - 1;
        if (idx < 0 || idx >= pile.length || !pile[idx].up) return false;
        const moving = pile.slice(idx);
        if (moving.length === 1) {
          for (let f = 0; f < 4; f++) {
            if (canOnFound(moving[0], f)) {
              saveSnap();
              pile.splice(idx);
              found[f].push(moving[0]);
              flipTopIfNeeded(from);
              score += 50; moves++;
              hooks.onScore(score);
              P.burst(colX(3 + f) + CW / 2, TOP_Y + CH / 2, 12, ['#fde047', '#10b981'], 140, 200, 3);
              audio.beep(660, 0.08, 'triangle', 0.04, 880);
              checkWin();
              return true;
            }
          }
        }
        for (let t = 0; t < 7; t++) {
          if (t === from) continue;
          if (moving[0].r === 13 && idx === 0 && tab[t].length === 0) continue; // avoid pointless king shuffle
          if (canOnTab(moving[0], t)) {
            saveSnap();
            pile.splice(idx);
            tab[t].push(...moving);
            flipTopIfNeeded(from);
            score += 10; moves++;
            hooks.onScore(score);
            audio.beep(420, 0.06, 'sine', 0.035);
            return true;
          }
        }
        return false;
      }
    };

    const coords = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return {
        px: ((e.clientX - r.left) * W) / (r.width || W),
        py: ((e.clientY - r.top) * H) / (r.height || H)
      };
    };

    let downPos = { px: 0, py: 0 };

    const onPointerDown = (e: PointerEvent) => {
      audio.unlock();
      if (won) { reset(); return; }
      if (paused) return;
      const { px, py } = coords(e);
      downPos = { px, py };

      // Header Undo / Auto buttons
      if (py < 36) {
        if (px >= 580 && px <= 665) { undo(); return; }
        if (px >= 675 && px <= 775) { reset(); return; }
      }

      // Stock click
      if (px >= colX(0) && px <= colX(0) + CW && py >= TOP_Y && py <= TOP_Y + CH) {
        saveSnap();
        if (stock.length > 0) {
          const c = stock.pop()!;
          c.up = true;
          waste.push(c);
          audio.beep(390, 0.04, 'sine', 0.03);
        } else if (waste.length > 0) {
          stock = waste.reverse().map((c) => ({ ...c, up: false }));
          waste = [];
          audio.beep(280, 0.06, 'sine', 0.03);
        }
        moves++;
        return;
      }

      // Waste drag/click
      if (waste.length > 0 && px >= colX(1) && px <= colX(1) + CW && py >= TOP_Y && py <= TOP_Y + CH) {
        const c = waste.pop()!;
        drag = { from: 'waste', cards: [c], px, py, ox: px - colX(1), oy: py - TOP_Y };
        return;
      }

      // Tableau drag/click
      for (let t = 0; t < 7; t++) {
        const x = colX(t);
        if (px < x || px > x + CW) continue;
        const pile = tab[t];
        if (!pile.length) continue;
        const step = Math.min(22, Math.floor((H - TAB_Y - CH - 12) / Math.max(1, pile.length)));
        for (let k = pile.length - 1; k >= 0; k--) {
          const cy = TAB_Y + k * step;
          const h = k === pile.length - 1 ? CH : step;
          if (py >= cy && py <= cy + h && pile[k].up) {
            const cards = pile.splice(k);
            drag = { from: t, cards, px, py, ox: px - x, oy: py - cy };
            return;
          }
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!drag) return;
      const { px, py } = coords(e);
      drag.px = px;
      drag.py = py;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!drag) return;
      const { px, py } = coords(e);
      const cur = drag;
      drag = null;

      // Put back temporarily so smart move or saveSnap works cleanly
      const restore = () => {
        if (cur.from === 'waste') waste.push(...cur.cards);
        else tab[cur.from].push(...cur.cards);
      };

      // If barely moved, treat as tap -> smart auto-move!
      if (Math.hypot(px - downPos.px, py - downPos.py) < 8) {
        restore();
        const idx = cur.from === 'waste' ? undefined : tab[cur.from].length - cur.cards.length;
        if (!trySmartMove(cur.from, idx)) audio.beep(190, 0.04, 'sine', 0.02);
        return;
      }

      // Check drop on foundations
      if (cur.cards.length === 1 && py <= TOP_Y + CH + 20) {
        for (let f = 0; f < 4; f++) {
          const fx = colX(3 + f);
          if (px >= fx - 12 && px <= fx + CW + 12 && canOnFound(cur.cards[0], f)) {
            restore();
            saveSnap();
            if (cur.from === 'waste') waste.pop();
            else { tab[cur.from].pop(); flipTopIfNeeded(cur.from); }
            found[f].push(cur.cards[0]);
            score += 50; moves++;
            hooks.onScore(score);
            P.burst(fx + CW / 2, TOP_Y + CH / 2, 12, ['#fde047', '#10b981'], 140, 200, 3);
            audio.beep(660, 0.08, 'triangle', 0.04, 880);
            checkWin();
            return;
          }
        }
      }

      // Check drop on tableau
      for (let t = 0; t < 7; t++) {
        const tx = colX(t);
        if (px >= tx - 10 && px <= tx + CW + 10 && t !== cur.from && canOnTab(cur.cards[0], t)) {
          restore();
          saveSnap();
          if (cur.from === 'waste') waste.pop();
          else { tab[cur.from].splice(tab[cur.from].length - cur.cards.length); flipTopIfNeeded(cur.from); }
          tab[t].push(...cur.cards);
          score += 10; moves++;
          hooks.onScore(score);
          audio.beep(420, 0.06, 'sine', 0.035);
          return;
        }
      }

      restore();
    };

    const onKey = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (e.key === 'p' || e.key === 'P') paused = !paused;
      if (e.key === 'u' || e.key === 'U') undo();
    };

    window.addEventListener('keydown', onKey);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);

    reset();

    const drawCard = (x: number, y: number, c: Card) => {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 8;
      if (!c.up) {
        const g = ctx.createLinearGradient(x, y, x + CW, y + CH);
        g.addColorStop(0, '#312e81');
        g.addColorStop(1, '#581c87');
        ctx.fillStyle = g;
        rr(ctx, x, y, CW, CH, 8);
        ctx.fill();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.5;
        rr(ctx, x + 5, y + 5, CW - 10, CH - 10, 5);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#f8fafc';
        rr(ctx, x, y, CW, CH, 8);
        ctx.fill();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        ctx.stroke();
        const col = isRed(c.s) ? '#e11d48' : '#0f172a';
        plainText(ctx, RANK_LBL[c.r], x + 11, y + 15, 13, col, 'left', 800);
        plainText(ctx, SUIT_SYM[c.s], x + CW - 11, y + 15, 14, col, 'right', 700);
        plainText(ctx, SUIT_SYM[c.s], x + CW / 2, y + CH / 2 + 4, 30, col, 'center', 700);
      }
      ctx.restore();
    };

    const drawEmptySlot = (x: number, y: number, label = '') => {
      ctx.save();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.32)';
      ctx.lineWidth = 1.5;
      ctx.fillStyle = 'rgba(6, 78, 59, 0.35)';
      rr(ctx, x, y, CW, CH, 8);
      ctx.fill();
      ctx.stroke();
      if (label) plainText(ctx, label, x + CW / 2, y + CH / 2, 22, 'rgba(250, 204, 21, 0.35)', 'center', 700);
      ctx.restore();
    };

    const loop = rafLoop((dt) => {
      if (!paused) P.update(dt);

      const bg = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.7);
      bg.addColorStop(0, '#065f46');
      bg.addColorStop(0.65, '#064e3b');
      bg.addColorStop(1, '#022c22');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Top bar
      plainText(ctx, 'SOLITAIRE LUXE', LEFT, 20, 16, '#fde047', 'left', 800);
      plainText(ctx, `SCORE ${score}   ·   MOVES ${moves}   ·   BEST ${best}`, W / 2 - 20, 20, 13, '#ecfdf5', 'center', 700);

      ctx.fillStyle = 'rgba(15,23,42,0.55)';
      rr(ctx, 580, 7, 84, 24, 6); ctx.fill();
      plainText(ctx, '↶ UNDO', 622, 19, 11, '#fde047', 'center', 700);
      ctx.fillStyle = 'rgba(15,23,42,0.55)';
      rr(ctx, 675, 7, 94, 24, 6); ctx.fill();
      plainText(ctx, '↻ DEAL NEW', 722, 19, 11, '#ecfdf5', 'center', 700);

      // Stock & Waste
      if (stock.length > 0) drawCard(colX(0), TOP_Y, { s: 0, r: 1, up: false });
      else drawEmptySlot(colX(0), TOP_Y, '↻');
      plainText(ctx, String(stock.length), colX(0) + CW / 2, TOP_Y + CH + 11, 10, '#a7f3d0', 'center', 700);

      drawEmptySlot(colX(1), TOP_Y);
      if (waste.length > 0) drawCard(colX(1), TOP_Y, waste[waste.length - 1]);

      // 4 Foundations
      for (let f = 0; f < 4; f++) {
        const fx = colX(3 + f);
        drawEmptySlot(fx, TOP_Y, SUIT_SYM[f]);
        if (found[f].length > 0) drawCard(fx, TOP_Y, found[f][found[f].length - 1]);
      }

      // 7 Tableau columns
      for (let t = 0; t < 7; t++) {
        const tx = colX(t);
        drawEmptySlot(tx, TAB_Y, 'K');
        const pile = tab[t];
        const step = Math.min(22, Math.floor((H - TAB_Y - CH - 12) / Math.max(1, pile.length)));
        for (let k = 0; k < pile.length; k++) {
          drawCard(tx, TAB_Y + k * step, pile[k]);
        }
      }

      // Dragged stack
      if (drag) {
        for (let k = 0; k < drag.cards.length; k++) {
          drawCard(drag.px - drag.ox, drag.py - drag.oy + k * 22, drag.cards[k]);
        }
      }

      P.draw(ctx);
      plainText(ctx, CREDIT, W - 12, H - 8, 10, 'rgba(209,250,229,0.5)', 'right', 500);

      if (paused || won) {
        overlayPanel(ctx, W / 2 - 190, H / 2 - 74, 380, 148);
        glowText(ctx, won ? 'ROYAL VICTORY!' : 'PAUSED', W / 2, H / 2 - 20, 28, '#fde047');
        plainText(ctx, won ? `Score: ${score} in ${moves} moves` : 'Press P or Pause to resume', W / 2, H / 2 + 16, 15, '#ecfdf5');
        if (won) plainText(ctx, 'Click / Tap anywhere to deal a new deck', W / 2, H / 2 + 44, 13, '#a7f3d0');
      }
    });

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
