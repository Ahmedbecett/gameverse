import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Mine Sweep — original GameVerse Studio puzzle game.
   Classic mine-sweeper re-lit in neon: first-click safety, flags via right-click
   or long-press, chord-open on numbers, clear-speed scoring and a chain combo.
   Defensive canvas/fx checks preserve headless unit-test compatibility. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

const COLS = 12;
const ROWS = 9;
const MINES = 14;
const CELL = 34;
const OX = (W - COLS * CELL) / 2;
const OY = 74;
const NUM_COLORS = ['', '#38bdf8', '#34d399', '#f43f5e', '#a855f7', '#f59e0b', '#22d3ee', '#e2e8f0', '#94a3b8'];

type Cell = { mine: boolean; open: boolean; flag: boolean; n: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let grid: Cell[][] = [];
    let score = 0, best = bestScore.get('mine-sweep');
    let flags = 0, opened = 0, elapsed = 0, chain = 1, chainTimer = 0;
    let firstClick = true, paused = false, ended = false, won = false;
    let shake = 0, revealAll = false;
    let sparks: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let longPress: { timer: number; cx: number; cy: number } | null = null;

    const empty = (): Cell[][] =>
      Array.from({ length: ROWS }, () =>
        Array.from({ length: COLS }, () => ({ mine: false, open: false, flag: false, n: 0 })));

    const forEach = (fn: (x: number, y: number) => void) => {
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) fn(x, y);
    };
    const neighbors = (x: number, y: number) => {
      const out: [number, number][] = [];
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS) out.push([nx, ny]);
        }
      return out;
    };
    const recount = () => {
      forEach((x, y) => {
        grid[y][x].n = neighbors(x, y).filter(([nx, ny]) => grid[ny][nx].mine).length;
      });
    };
    const placeMines = (safeX: number, safeY: number) => {
      const banned = new Set([`${safeX},${safeY}`, ...neighbors(safeX, safeY).map(([a, b]) => `${a},${b}`)]);
      // Fisher–Yates over safe candidates — no rejection sampling, so a pathological
      // RNG (deterministic tests) can never spin forever.
      const pool: [number, number][] = [];
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++)
          if (!banned.has(`${x},${y}`)) pool.push([x, y]);
      for (let i = pool.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      for (let i = 0; i < Math.min(MINES, pool.length); i++) {
        const [x, y] = pool[i];
        grid[y][x].mine = true;
      }
      recount();
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 30;
        sparks.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (sparks.length > 160) sparks.splice(0, sparks.length - 160);
    };

    const checkWin = () => {
      if (opened >= COLS * ROWS - MINES && !won) {
        won = true;
        ended = true;
        const bonus = Math.max(0, 900 - Math.floor(elapsed) * 6);
        score += bonus;
        if (score > best) { best = score; bestScore.submit('mine-sweep', score); }
        audio.chord([523, 659, 784, 1047], 0.16, 'triangle', 0.05);
        hooks.onScore(score);
        hooks.onEnd(score);
      }
    };

    const openCell = (x: number, y: number) => {
      const c = grid[y][x];
      if (c.open || c.flag || won || ended) return;
      if (firstClick) {
        firstClick = false;
        placeMines(x, y);
      }
      if (c.mine) {
        revealAll = true;
        ended = true;
        shake = 12;
        audio.chord([300, 200, 120], 0.26, 'sawtooth', 0.055);
        burst(OX + x * CELL + CELL / 2, OY + y * CELL + CELL / 2, '#f43f5e', 26);
        if (score > best) { best = score; bestScore.submit('mine-sweep', score); }
        hooks.onEnd(score);
        return;
      }
      // flood open
      const stack: [number, number][] = [[x, y]];
      let openedNow = 0;
      while (stack.length) {
        const [cx, cy] = stack.pop()!;
        const cc = grid[cy][cx];
        if (cc.open || cc.flag || cc.mine) continue;
        cc.open = true;
        opened++;
        openedNow++;
        if (cc.n === 0) for (const [nx, ny] of neighbors(cx, cy)) if (!grid[ny][nx].open) stack.push([nx, ny]);
      }
      if (openedNow > 0) {
        chain = chainTimer > 0 ? Math.min(chain + 1, 8) : 1;
        chainTimer = 2.4;
        const pts = openedNow * 10 * chain;
        score += pts;
        if (score > best) { best = score; bestScore.submit('mine-sweep', score); }
        audio.beep(430 + chain * 60, 0.07, 'triangle', 0.04);
        if (openedNow > 4) burst(OX + x * CELL + CELL / 2, OY + y * CELL + CELL / 2, '#22d3ee', 10);
        hooks.onScore(score);
        checkWin();
      }
    };

    const toggleFlag = (x: number, y: number) => {
      const c = grid[y][x];
      if (c.open || won || ended) return;
      c.flag = !c.flag;
      flags += c.flag ? 1 : -1;
      audio.beep(c.flag ? 700 : 500, 0.05, 'square', 0.035);
    };

    const chord = (x: number, y: number) => {
      const c = grid[y][x];
      if (!c.open || c.n === 0) return;
      const ns = neighbors(x, y);
      const fl = ns.filter(([nx, ny]) => grid[ny][nx].flag).length;
      if (fl === c.n) for (const [nx, ny] of ns) openCell(nx, ny);
    };

    const reset = () => {
      grid = empty();
      score = 0; flags = 0; opened = 0; elapsed = 0; chain = 1; chainTimer = 0;
      firstClick = true; paused = false; ended = false; won = false;
      shake = 0; revealAll = false;
      sparks = [];
      longPress = null;
      hooks.onScore(0);
    };

    const cellAt = (e: PointerEvent): [number, number] | null => {
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || W);
      const py = ((e.clientY - rect.top) * H) / (rect.height || H);
      const x = Math.floor((px - OX) / CELL);
      const y = Math.floor((py - OY) / CELL);
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
      return [x, y];
    };

    const onContext = (e: Event) => e.preventDefault();
    const pointerDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended && e.type === 'pointerdown') { reset(); return; }
      if (paused || ended) return;
      const cell = cellAt(e);
      if (!cell) return;
      if (e.button === 2) { toggleFlag(cell[0], cell[1]); return; }
      // long-press to flag (touch)
      longPress = { timer: 0.45, cx: cell[0], cy: cell[1] };
    };
    const pointerUp = (e: PointerEvent) => {
      if (paused || ended) return;
      const wasLP = longPress && longPress.timer > 0 && longPress.timer < 0.44;
      longPress = null;
      if (e.button === 2) return;
      const cell = cellAt(e);
      if (!cell) return;
      const c = grid[cell[1]][cell[0]];
      if (wasLP) { toggleFlag(cell[0], cell[1]); return; }
      if (c.open) chord(cell[0], cell[1]);
      else openCell(cell[0], cell[1]);
    };
    const pointerMove = () => { /* long-press cancelled on move */ if (longPress) longPress.timer = 0; };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      if (!down) return;
      if (ended && (e.key === 'Enter' || e.key === ' ')) { reset(); return; }
      if (e.key === 'p' || e.key === 'P') paused = !paused;
    };

    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', pointerDown);
    canvas.addEventListener('pointerup', pointerUp);
    canvas.addEventListener('pointermove', pointerMove);
    canvas.addEventListener('contextmenu', onContext);

    const loop = rafLoop((dt) => {
      if (!paused && !ended) {
        elapsed += dt;
        chainTimer -= dt;
        if (chainTimer <= 0) chain = 1;
        if (longPress) {
          longPress.timer -= dt;
          if (longPress.timer <= 0) {
            const { cx, cy } = longPress;
            longPress = null;
            toggleFlag(cx, cy);
          }
        }
        shake = Math.max(0, shake - dt * 18);
        for (const sp of sparks) { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 200 * dt; sp.life -= dt; }
        sparks = sparks.filter((sp) => sp.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 62) * shake, Math.cos(elapsed * 53) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#050816');
        bg.addColorStop(1, '#101a3d');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (let y = 0; y < ROWS; y++)
          for (let x = 0; x < COLS; x++) {
            const c = grid[y][x];
            const cx = OX + x * CELL, cy = OY + y * CELL;
            const showMine = (revealAll || ended) && c.mine;
            if (c.open || showMine) {
              ctx.fillStyle = c.mine && showMine && (revealAll || ended) && !c.flag ? 'rgba(244,63,94,.25)' : 'rgba(15,23,42,.9)';
              ctx.fillRect(cx + 1, cy + 1, CELL - 2, CELL - 2);
              if (c.mine && showMine) {
                ctx.fillStyle = '#f43f5e';
                ctx.shadowColor = '#f43f5e';
                ctx.shadowBlur = 10;
                ctx.beginPath(); ctx.arc(cx + CELL / 2, cy + CELL / 2, 9, 0, Math.PI * 2); ctx.fill();
                ctx.shadowBlur = 0;
                ctx.strokeStyle = '#fda4af';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(cx + CELL / 2 - 12, cy + CELL / 2); ctx.lineTo(cx + CELL / 2 + 12, cy + CELL / 2);
                ctx.moveTo(cx + CELL / 2, cy + CELL / 2 - 12); ctx.lineTo(cx + CELL / 2, cy + CELL / 2 + 12);
                ctx.stroke();
              } else if (c.n > 0) {
                ctx.fillStyle = NUM_COLORS[c.n];
                ctx.font = '800 17px system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(String(c.n), cx + CELL / 2, cy + CELL / 2 + 1);
              }
            } else {
              const g = ctx.createLinearGradient(cx, cy, cx, cy + CELL);
              g.addColorStop(0, '#1e293b');
              g.addColorStop(1, '#0f172a');
              ctx.fillStyle = g;
              ctx.fillRect(cx + 1, cy + 1, CELL - 2, CELL - 2);
              ctx.strokeStyle = 'rgba(148,163,184,.25)';
              ctx.lineWidth = 1;
              ctx.strokeRect(cx + 2, cy + 2, CELL - 4, CELL - 4);
              if (c.flag) {
                ctx.fillStyle = '#facc15';
                ctx.shadowColor = '#facc15';
                ctx.shadowBlur = 8;
                ctx.beginPath();
                ctx.moveTo(cx + 12, cy + 10);
                ctx.lineTo(cx + 12, cy + 24);
                ctx.lineTo(cx + 24, cy + 17);
                ctx.closePath();
                ctx.fill();
                ctx.shadowBlur = 0;
                ctx.fillStyle = '#94a3b8';
                ctx.fillRect(cx + 10, cy + 24, 12, 3);
              }
            }
            if (longPress && longPress.cx === x && longPress.cy === y) {
              ctx.strokeStyle = '#22d3ee';
              ctx.lineWidth = 3;
              ctx.strokeRect(cx + 2, cy + 2, CELL - 4, CELL - 4);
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
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 20, 34);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 14px system-ui, sans-serif';
        ctx.fillText(`⏱ ${elapsed.toFixed(1)}s`, W / 2, 34);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#f43f5e';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText(`💣 ${Math.max(0, MINES - flags)}`, W - 20, 34);
        if (chain > 1 && chainTimer > 0) {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#fde047';
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.fillText(`CHAIN x${chain}`, 20, 56);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 12);
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(148,163,184,.7)';
        ctx.font = '600 12px system-ui, sans-serif';
        ctx.fillText('Left-click open · Right-click / long-press flag', W / 2, H - 12);
        ctx.restore();
      } else {
        ctx.fillStyle = '#080e24';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score}  Flags: ${MINES - flags}`, 20, 30);
        for (let y = 0; y < ROWS; y++)
          for (let x = 0; x < COLS; x++) {
            const c = grid[y][x];
            if (c.open) {
              ctx.fillStyle = '#0f172a';
              ctx.fillRect(OX + x * CELL, OY + y * CELL, CELL, CELL);
              if (c.n) { ctx.fillStyle = '#38bdf8'; ctx.fillText(String(c.n), OX + x * CELL + 12, OY + y * CELL + 22); }
            } else {
              ctx.fillStyle = '#1e293b';
              ctx.fillRect(OX + x * CELL, OY + y * CELL, CELL, CELL);
            }
          }
      }

      if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        const title = won ? `Cleared! — Score ${score}` : paused ? 'Paused' : `Boom! — Score ${score}`;
        ctx.fillText(title, W / 2, H / 2 - 8);
        if (!paused) {
          ctx.fillStyle = '#94a3b8';
          ctx.font = '15px system-ui, sans-serif';
          ctx.fillText('Tap or press Enter / Restart to play again', W / 2, H / 2 + 26);
        } else {
          ctx.fillStyle = '#94a3b8';
          ctx.font = '15px system-ui, sans-serif';
          ctx.fillText('Press P or Pause to resume', W / 2, H / 2 + 26);
        }
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', key);
        canvas.removeEventListener('pointerdown', pointerDown);
        canvas.removeEventListener('pointerup', pointerUp);
        canvas.removeEventListener('pointermove', pointerMove);
        canvas.removeEventListener('contextmenu', onContext);
      },
      pause() { paused = !paused; },
      input() { /* grid game — pointer only */ }
    };
  }
};
export default engine;
