import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Hex Path — original GameVerse Studio hex-grid path drawing puzzle.
   Connect the start hex to the goal by dragging across matching colors.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

const COLS = 7;
const ROWS = 7;
const HEX_R = 30;
const COLORS = ['#22d3ee', '#f43f5e', '#fde047', '#34d399', '#a855f7'];
const SQ3 = Math.sqrt(3);

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let grid: number[][] = [];
    let path: { c: number; r: number }[] = [];
    let drawing = false;
    let start = { c: 0, r: 0 };
    let goal = { c: COLS - 1, r: ROWS - 1 };
    let level = 1, score = 0, best = bestScore.get('hex-path');
    let moves = 0, maxMoves = 3;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, celebrate = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const OX = (W - (COLS * 1.5 * HEX_R + HEX_R * 0.5)) / 2 + HEX_R;
    const OY = 70 + HEX_R;

    const hexCenter = (c: number, r: number) => ({
      x: OX + c * HEX_R * 1.5,
      y: OY + r * HEX_R * SQ3 + (c % 2 ? HEX_R * SQ3 * 0.5 : 0)
    });

    const at = (c: number, r: number) => {
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return -1;
      return grid[r][c];
    };

    const neighbors = (c: number, r: number): [number, number][] => {
      const odd = c % 2 === 1;
      const deltas: [number, number][] = odd
        ? [[-1, 0], [1, 0], [0, -1], [1, -1], [-1, 1], [1, 1]]
        : [[-1, 0], [1, 0], [0, -1], [-1, -1], [-1, 1], [0, 1]];
      return deltas
        .map(([dc, dr]) => [c + dc, r + dr] as [number, number])
        .filter(([cc, rr]) => cc >= 0 && cc < COLS && rr >= 0 && rr < ROWS);
    };

    const build = (lv: number) => {
      grid = Array.from({ length: ROWS }, () =>
        Array.from({ length: COLS }, () => (Math.random() * COLORS.length) | 0));
      start = { c: 0, r: (Math.random() * ROWS) | 0 };
      goal = { c: COLS - 1, r: (Math.random() * ROWS) | 0 };
      grid[start.r][start.c] = grid[goal.r][goal.c]; // force matching color path possible-ish
      path = [{ ...start }];
      moves = 0;
      maxMoves = Math.max(1, 4 - Math.floor(lv / 3));
      drawing = false;
      celebrate = 0;
    };

    const reset = () => {
      level = 1; score = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0;
      particles = []; floats = [];
      build(1);
      hooks.onScore(0);
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 55 + (i % 4) * 35;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 150) particles.splice(0, particles.length - 150);
    };

    const hexAt = (px: number, py: number): { c: number; r: number } | null => {
      let bestI: { c: number; r: number } | null = null;
      let bestD = HEX_R;
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
          const h = hexCenter(c, r);
          const d = Math.hypot(h.x - px, h.y - py);
          if (d < bestD) { bestD = d; bestI = { c, r }; }
        }
      return bestI;
    };

    const extendTo = (cell: { c: number; r: number }) => {
      const last = path[path.length - 1];
      if (!last) return;
      if (cell.c === last.c && cell.r === last.r) return;
      // must be neighbor and same color as start
      const nbs = neighbors(last.c, last.r);
      if (!nbs.some(([c, r]) => c === cell.c && r === cell.r)) return;
      if (grid[cell.r][cell.c] !== grid[start.r][start.c]) return;
      // don't revisit except backtracking
      const idx = path.findIndex((p) => p.c === cell.c && p.r === cell.r);
      if (idx >= 0) {
        path = path.slice(0, idx + 1);
        return;
      }
      path.push(cell);
      audio.beep(440 + path.length * 30, 0.04, 'triangle', 0.03);
      hooks.onScore(score);

      if (cell.c === goal.c && cell.r === goal.r) {
        // success
        const pts = path.length * 20 * level;
        score += pts;
        celebrate = 0.9;
        shake = 8;
        audio.chord([523, 659, 784], 0.12, 'triangle', 0.05);
        for (const p of path) {
          const h = hexCenter(p.c, p.r);
          burst(h.x, h.y, COLORS[grid[p.r][p.c]], 6);
        }
        floats.push({ x: W / 2, y: H / 2, text: `+${pts}`, life: 0.9, col: '#fde047' });
        hooks.onScore(score);
        if (score > best) best = score;
        if (level >= 8) {
          ended = true;
          if (score > best) { best = score; bestScore.submit('hex-path', score); }
          hooks.onScore(score);
          hooks.onEnd(score);
        } else {
          setTimeout(() => {
            if (!ended && !paused) {
              level++;
              build(level);
              hooks.onScore(score);
            }
          }, 700);
        }
      }
    };

    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused || celebrate > 0) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const py = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      const cell = hexAt(px, py);
      if (cell && cell.c === start.c && cell.r === start.r) {
        drawing = true;
        path = [{ ...start }];
      }
    };
    const onMove = (e: PointerEvent) => {
      if (!drawing || paused || ended) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const py = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      const cell = hexAt(px, py);
      if (cell) extendTo(cell);
    };
    const onUp = () => {
      if (!drawing) return;
      drawing = false;
      const last = path[path.length - 1];
      if (!(last && last.c === goal.c && last.r === goal.r)) {
        // failed attempt — reset path, lose a move
        moves++;
        audio.beep(200, 0.08, 'sine', 0.035);
        if (moves >= maxMoves) {
          ended = true;
          if (score > best) { best = score; bestScore.submit('hex-path', score); }
          hooks.onScore(score);
          hooks.onEnd(score);
        }
        path = [{ ...start }];
      }
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === ' ' || e.key === 'Enter') {
        // auto-solve helper: BFS same-color path start→goal
        const color = grid[start.r][start.c];
        const prev = new Map<string, string>();
        const q: { c: number; r: number }[] = [start];
        const seen = new Set([`${start.c},${start.r}`]);
        let found = false;
        while (q.length && !found) {
          const cur = q.shift()!;
          for (const [nc, nr] of neighbors(cur.c, cur.r)) {
            const key2 = `${nc},${nr}`;
            if (seen.has(key2)) continue;
            if (grid[nr][nc] !== color) continue;
            seen.add(key2);
            prev.set(key2, `${cur.c},${cur.r}`);
            if (nc === goal.c && nr === goal.r) { found = true; break; }
            q.push({ c: nc, r: nr });
          }
        }
        if (found) {
          const chain: { c: number; r: number }[] = [];
          let k: string | undefined = `${goal.c},${goal.r}`;
          while (k) {
            const [c, r] = k.split(',').map(Number);
            chain.unshift({ c, r });
            k = prev.get(k);
          }
          path = chain;
          const pts = path.length * 20 * level;
          score += pts;
          celebrate = 0.9;
          audio.chord([523, 659, 784], 0.12, 'triangle', 0.05);
          hooks.onScore(score);
          if (level >= 8) {
            ended = true;
            if (score > best) { best = score; bestScore.submit('hex-path', score); }
            hooks.onEnd(score);
          } else {
            setTimeout(() => {
              if (!ended && !paused) { level++; build(level); hooks.onScore(score); }
            }, 700);
          }
        }
        e.preventDefault?.();
      }
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (celebrate > 0) celebrate -= dt;
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 140 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 36 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      const drawHex = (x: number, y: number, r: number, fill: string, stroke?: string) => {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i - Math.PI / 2;
          const px = x + Math.cos(a) * r;
          const py = y + Math.sin(a) * r;
          if (i) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        if (stroke) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      };

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0a0614');
        bg.addColorStop(1, '#151030');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        const pathSet = new Set(path.map((p) => `${p.c},${p.r}`));
        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++) {
            const h = hexCenter(c, r);
            const col = COLORS[grid[r][c]];
            const onPath = pathSet.has(`${c},${r}`);
            const isStart = c === start.c && r === start.r;
            const isGoal = c === goal.c && r === goal.r;
            drawHex(
              h.x, h.y, HEX_R - 3,
              onPath ? col : `${col}55`,
              isStart || isGoal ? '#fff' : onPath ? '#fff' : undefined
            );
            if (isStart || isGoal) {
              ctx.fillStyle = '#fff';
              ctx.font = 'bold 13px system-ui, sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(isStart ? 'S' : 'G', h.x, h.y + 1);
            }
          }

        // path polyline
        if (path.length > 1) {
          ctx.strokeStyle = 'rgba(255,255,255,.85)';
          ctx.lineWidth = 5;
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          ctx.beginPath();
          path.forEach((p, i) => {
            const h = hexCenter(p.c, p.r);
            if (i) ctx.lineTo(h.x, h.y);
            else ctx.moveTo(h.x, h.y);
          });
          ctx.stroke();
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.9);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 22px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(f.text, f.x, f.y);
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
        ctx.fillStyle = moves >= maxMoves - 1 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`TRIES ${maxMoves - moves}`, W - 18, 32);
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
        ctx.fillText(`Score: ${score} Level: ${level} Path: ${path.length}`, 20, 30);
        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++) {
            const h = hexCenter(c, r);
            ctx.fillStyle = COLORS[grid[r][c]];
            ctx.beginPath(); ctx.arc(h.x, h.y, 14, 0, Math.PI * 2); ctx.fill();
          }
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('HEX PATH', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Drag from S to G across same-color hexes · space auto-solves', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Path Lost — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${level - 1} levels · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('keydown', key);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (down && action === 'jump') { if (!started) started = true; else if (ended) reset(); }
      }
    };
  }
};
export default engine;
