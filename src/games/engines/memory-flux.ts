import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Memory Flux — original GameVerse Studio memory pair game.
   Flip neon cards, match pairs under a shrinking timer, streak bonuses.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

const COLS = 6;
const ROWS = 4;
const CARD_W = 78;
const CARD_H = 96;
const OX = (W - COLS * CARD_W) / 2;
const OY = 96;
const SYMBOLS = ['◆', '●', '▲', '■', '★', '✦', '☾', '♠', '♥', '♦', '♣', '⬡'];

type Card = { id: number; sym: number; pair: string; open: boolean; matched: boolean; flip: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let cards: Card[] = [];
    let sel: number[] = [];
    let lock = false, lockT = 0;
    let score = 0, best = bestScore.get('memory-flux');
    let matches = 0, combo = 0, timeLeft = 75, totalPairs = 12;
    let paused = false, ended = false, started = false, won = false;
    let shake = 0, elapsed = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const COLS_COLORS = ['#22d3ee', '#a855f7', '#fde047', '#f43f5e', '#34d399', '#818cf8'];

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 30;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 140) particles.splice(0, particles.length - 140);
    };

    const shuffle = <T,>(arr: T[]): T[] => {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };

    const reset = () => {
      const pairs = shuffle(SYMBOLS).slice(0, totalPairs);
      const deck = shuffle([...pairs, ...pairs]);
      cards = deck.map((pair, i) => ({ id: i, pair, sym: SYMBOLS.indexOf(pair), open: false, matched: false, flip: 0 }));
      sel = []; lock = false; lockT = 0;
      score = 0; matches = 0; combo = 0; timeLeft = 75;
      paused = false; ended = false; started = false; won = false;
      shake = 0; elapsed = 0; particles = [];
      hooks.onScore(0);
    };

    const endRun = (win: boolean) => {
      ended = true;
      if (win) score += Math.floor(timeLeft) * 12;
      audio.chord(win ? [523, 659, 784, 1047] : [330, 262, 196], 0.18, win ? 'triangle' : 'sawtooth', 0.05);
      if (score > best) { best = score; bestScore.submit('memory-flux', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const flip = (i: number) => {
      if (!started || paused || ended || lock) return;
      const c = cards[i];
      if (!c || c.open || c.matched) return;
      audio.unlock();
      c.open = true;
      c.flip = 0.2;
      audio.beep(520 + sel.length * 80, 0.05, 'sine', 0.035);
      sel.push(i);

      if (sel.length === 2) {
        lock = true;
        lockT = 0.55;
        const a = cards[sel[0]];
        const b = cards[sel[1]];
        if (a.pair === b.pair) {
          a.matched = true;
          b.matched = true;
          matches++;
          combo++;
          const pts = 40 + Math.min(80, combo * 10);
          score += pts;
          audio.chord([660, 880], 0.1, 'triangle', 0.05);
          const ax = OX + (sel[0] % COLS) * CARD_W + CARD_W / 2;
          const ay = OY + Math.floor(sel[0] / COLS) * CARD_H + CARD_H / 2;
          burst(ax, ay, COLS_COLORS[a.sym % COLS_COLORS.length], 14);
          sel = [];
          lock = false;
          hooks.onScore(score);
          if (matches >= totalPairs) {
            won = true;
            endRun(true);
          }
        } else {
          combo = 0;
          audio.beep(200, 0.1, 'square', 0.04);
          hooks.onScore(score);
        }
      }
    };

    const onPointer = (e: PointerEvent) => {
      if (e.type !== 'pointerdown') return;
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused || lock) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || W);
      const py = ((e.clientY - rect.top) * H) / (rect.height || H);
      const c = Math.floor((px - OX) / CARD_W);
      const r = Math.floor((py - OY) / CARD_H);
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return;
      flip(r * COLS + c);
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
        timeLeft -= dt;
        shake = Math.max(0, shake - dt * 16);
        if (lockT > 0) {
          lockT -= dt;
          if (lockT <= 0) {
            for (const i of sel) cards[i].open = false;
            sel = [];
            lock = false;
          }
        }
        for (const c of cards) if (c.flip > 0) c.flip -= dt;
        if (timeLeft <= 0) { timeLeft = 0; endRun(false); }
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0a0618');
        bg.addColorStop(1, '#141033');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (let i = 0; i < cards.length; i++) {
          const c = cards[i];
          const x = OX + (i % COLS) * CARD_W;
          const y = OY + Math.floor(i / COLS) * CARD_H;
          const showFace = c.open || c.matched;
          const col = COLS_COLORS[c.sym % COLS_COLORS.length];

          if (showFace) {
            ctx.fillStyle = c.matched ? 'rgba(15,23,42,.5)' : 'rgba(15,23,42,.95)';
            ctx.strokeStyle = c.matched ? 'rgba(52,211,153,.7)' : col;
            ctx.lineWidth = 2.5;
            ctx.shadowColor = c.matched ? '#34d399' : col;
            ctx.shadowBlur = c.matched ? 16 : 10;
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(x + 4, y + 4, CARD_W - 8, CARD_H - 8, 10) : ctx.rect(x + 4, y + 4, CARD_W - 8, CARD_H - 8);
            ctx.fill();
            ctx.stroke();
            ctx.shadowBlur = 0;
            if (c.matched) ctx.globalAlpha = 0.55;
            ctx.fillStyle = col;
            ctx.font = 'bold 34px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(SYMBOLS[c.sym], x + CARD_W / 2, y + CARD_H / 2 + 2);
            ctx.globalAlpha = 1;
          } else {
            const g = ctx.createLinearGradient(x, y, x + CARD_W, y + CARD_H);
            g.addColorStop(0, '#1e293b');
            g.addColorStop(1, '#0f172a');
            ctx.fillStyle = g;
            ctx.strokeStyle = 'rgba(56,189,248,.5)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(x + 4, y + 4, CARD_W - 8, CARD_H - 8, 10) : ctx.rect(x + 4, y + 4, CARD_W - 8, CARD_H - 8);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = 'rgba(148,163,184,.4)';
            ctx.font = 'bold 22px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('?', x + CARD_W / 2, y + CARD_H / 2);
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
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = timeLeft < 15 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText(`⏱ ${timeLeft.toFixed(1)}s`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#34d399';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText(`${matches}/${totalPairs} PAIRS`, W - 18, 32);
        if (combo > 1) {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#fde047';
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.fillText(`COMBO x${combo}`, 18, 54);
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
        ctx.fillText(`Score: ${score} Pairs: ${matches}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('MEMORY FLUX', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Tap cards to flip · match all 12 pairs before the timer dies', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(won ? `All Matched — Score ${score}` : paused ? 'Paused' : `Time Up — Score ${score}`, W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(won ? 'Space / Restart for a new deck' : paused ? 'Press P or Pause to resume' : 'Space / Restart to try again', W / 2, H / 2 + 26);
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
