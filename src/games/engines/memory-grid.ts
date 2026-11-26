import { setupCanvas, W, H, type EngineModule } from '../engine-types';

/* Memory Grid — original GameVerse concentration game. Flip pairs, clear the board. */
const COLS = 4, ROWS = 4, PAIRS = (COLS * ROWS) / 2;
const COLORS = ['#38bdf8', '#a855f7', '#22c55e', '#f59e0b', '#f472b6', '#4ade80', '#60a5fa', '#fb7185'];

type Card = { sym: number; flipped: boolean; matched: boolean };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    let cards: Card[] = [];
    let first: number | null = null;
    let lock = false;
    let moves = 0;
    let matched = 0;
    let startedAt = 0;
    let ended = false;
    let mismatchTimer: ReturnType<typeof setTimeout> | undefined;

    function deal() {
      clearTimeout(mismatchTimer);
      const syms = [...Array(PAIRS).keys(), ...Array(PAIRS).keys()]
        .map((s) => ({ s, r: Math.random() }))
        .sort((a, b) => a.r - b.r)
        .map((x) => x.s);
      cards = syms.map((sym) => ({ sym, flipped: false, matched: false }));
      first = null; lock = false; moves = 0; matched = 0; startedAt = 0; ended = false;
      hooks.onScore(0);
      draw();
    }

    function cardAt(x: number, y: number): number | null {
      const gw = 150, gh = 90, ox = (W - (COLS * gw + (COLS - 1) * 12)) / 2, oy = (H - (ROWS * gh + (ROWS - 1) * 12)) / 2;
      for (let i = 0; i < cards.length; i++) {
        const cx = ox + (i % COLS) * (gw + 12), cy = oy + Math.floor(i / COLS) * (gh + 12);
        if (x >= cx && x <= cx + gw && y >= cy && y <= cy + gh) return i;
      }
      return null;
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#070b18'; ctx.fillRect(0, 0, W, H);
      const gw = 150, gh = 90, ox = (W - (COLS * gw + (COLS - 1) * 12)) / 2, oy = (H - (ROWS * gh + (ROWS - 1) * 12)) / 2;
      cards.forEach((c, i) => {
        const x = ox + (i % COLS) * (gw + 12), y = oy + Math.floor(i / COLS) * (gh + 12);
        ctx.fillStyle = c.matched ? '#123524' : c.flipped ? '#1b2450' : '#101a3a';
        ctx.strokeStyle = c.matched ? '#22c55e' : '#2a3a72';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(x, y, gw, gh, 12); ctx.fill(); ctx.stroke();
        if (c.flipped || c.matched) {
          ctx.fillStyle = COLORS[c.sym];
          ctx.beginPath(); ctx.arc(x + gw / 2, y + gh / 2, 22, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#070b18'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(String(c.sym + 1), x + gw / 2, y + gh / 2 + 1);
        } else {
          ctx.fillStyle = '#22305e'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('?', x + gw / 2, y + gh / 2);
        }
      });
      ctx.fillStyle = '#93a0c9'; ctx.font = '14px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText(`Moves: ${moves}   Pairs: ${matched}/${PAIRS}`, 16, 12);
    }

    function onClick(e: MouseEvent) {
      if (ended || lock) return;
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
      const i = cardAt(x, y);
      if (i == null || cards[i].flipped || cards[i].matched) return;
      if (!startedAt) startedAt = performance.now();
      cards[i].flipped = true;
      if (first == null) { first = i; draw(); return; }
      moves++;
      const a = first; first = null;
      if (cards[a].sym === cards[i].sym) {
        cards[a].matched = cards[i].matched = true;
        matched++;
        hooks.onScore(matched * 100);
        if (matched === PAIRS) {
          ended = true;
          const secs = Math.round((performance.now() - startedAt) / 1000);
          const bonus = Math.max(0, 400 - secs * 4 - moves * 5);
          hooks.onEnd(matched * 100 + bonus);
        }
        draw();
      } else {
        lock = true; draw();
        mismatchTimer = setTimeout(() => { cards[a].flipped = false; cards[i].flipped = false; lock = false; draw(); }, 700);
      }
    }

    function onTouch(e: TouchEvent) {
      e.preventDefault();
      const t0 = e.changedTouches[0];
      onClick({ clientX: t0.clientX, clientY: t0.clientY } as MouseEvent);
    }

    canvas.addEventListener('click', onClick);
    canvas.addEventListener('touchstart', onTouch, { passive: false });
    deal();
    return {
      restart: deal,
      stop: () => { clearTimeout(mismatchTimer); canvas.removeEventListener('click', onClick); canvas.removeEventListener('touchstart', onTouch); }
    };
  }
};
export default engine;
