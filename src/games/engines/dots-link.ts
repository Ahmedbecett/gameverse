import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Dots Link — original GameVerse Studio color-path puzzle.
   Drag across same-color dots to clear chains; gravity drop, cascade combos,
   limited moves, target scores per level. Headless-safe canvas/fx. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

const COLS = 8;
const ROWS = 8;
const CELL = 44;
const OX = (W - COLS * CELL) / 2;
const OY = 76;
const COLORS = ['#22d3ee', '#a855f7', '#fde047', '#f43f5e', '#34d399'];

type Dot = { color: number; alive: boolean };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let grid: Dot[][] = [];
    let path: { x: number; y: number }[] = [];
    let linking = false;
    let score = 0, best = bestScore.get('dots-link');
    let moves = 25, level = 1, target = 400;
    let combo = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, clearT = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const cellAt = (px: number, py: number): [number, number] | null => {
      const c = Math.floor((px - OX) / CELL);
      const r = Math.floor((py - OY) / CELL);
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return null;
      return [c, r];
    };
    const center = (c: number, r: number) => ({ x: OX + c * CELL + CELL / 2, y: OY + r * CELL + CELL / 2 });

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 30;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 140) particles.splice(0, particles.length - 140);
    };

    const fillGrid = () => {
      grid = Array.from({ length: ROWS }, () =>
        Array.from({ length: COLS }, () => ({ color: (Math.random() * COLORS.length) | 0, alive: true })));
      // ensure some chains exist
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS - 2; c++)
          if (grid[r][c].color === grid[r][c + 1].color && grid[r][c + 1].color === grid[r][c + 2].color)
            grid[r][c + 1].color = (grid[r][c + 1].color + 1) % COLORS.length;
    };

    const reset = () => {
      score = 0; moves = 25; level = 1; target = 400; combo = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; clearT = 0;
      particles = []; floats = [];
      path = []; linking = false;
      fillGrid();
      hooks.onScore(0);
    };

    const applyGravity = () => {
      for (let c = 0; c < COLS; c++) {
        let write = ROWS - 1;
        for (let r = ROWS - 1; r >= 0; r--) {
          if (grid[r][c].alive) {
            if (write !== r) {
              grid[write][c] = grid[r][c];
              grid[r][c] = { color: 0, alive: false };
            }
            write--;
          }
        }
        for (let r = write; r >= 0; r--) grid[r][c] = { color: (Math.random() * COLORS.length) | 0, alive: true };
      }
    };

    const endRun = (win: boolean) => {
      ended = true;
      if (win) score += moves * 15;
      audio.chord(win ? [523, 659, 784] : [330, 262, 196], 0.18, win ? 'triangle' : 'sawtooth', 0.05);
      if (score > best) { best = score; bestScore.submit('dots-link', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const commitPath = () => {
      if (path.length < 3) { path = []; linking = false; return; }
      const color = grid[path[0].y][path[0].x].color;
      const n = path.length;
      const pts = n * n * 3;
      score += pts;
      combo = n;
      for (const p of path) {
        grid[p.y][p.x].alive = false;
        burst(center(p.x, p.y).x, center(p.x, p.y).y, COLORS[color], 8);
      }
      floats.push({
        x: center(path[0].x, path[0].y).x,
        y: center(path[0].x, path[0].y).y,
        text: `+${pts}`,
        life: 0.8,
        col: COLORS[color]
      });
      audio.chord([523, 659, 784].slice(0, Math.min(3, 1 + Math.floor(n / 4))), 0.1, 'triangle', 0.05);
      path = [];
      linking = false;
      moves--;
      applyGravity();
      clearT = 0.35;
      shake = 4;
      hooks.onScore(score);
      if (score >= target) {
        level++;
        target = 400 + (level - 1) * 350;
        moves = Math.min(30, moves + 8);
        audio.chord([440, 554, 659, 880], 0.12, 'triangle', 0.05);
        floats.push({ x: W / 2, y: H / 2, text: `LEVEL ${level}!`, life: 1.2, col: '#fde047' });
        hooks.onScore(score);
      }
      if (moves <= 0) endRun(score >= target);
    };

    const onPointer = (e: PointerEvent) => {
      audio.unlock();
      if (e.type === 'pointerup' || e.type === 'pointercancel') {
        if (linking) commitPath();
        linking = false;
        return;
      }
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || W);
      const py = ((e.clientY - rect.top) * H) / (rect.height || H);
      const cell = cellAt(px, py);
      if (!cell) return;
      const [c, r] = cell;
      if (!grid[r][c].alive) return;
      if (!linking) {
        linking = true;
        path = [{ x: c, y: r }];
        audio.beep(440, 0.04, 'sine', 0.03);
      } else {
        const last = path[path.length - 1];
        const dist = Math.abs(last.x - c) + Math.abs(last.y - r);
        if (dist === 0) return;
        // backtrack
        if (path.length >= 2 && path[path.length - 2].x === c && path[path.length - 2].y === r) {
          path.pop();
          audio.beep(320, 0.03, 'sine', 0.025);
          return;
        }
        if (dist === 1 && grid[r][c].color === grid[path[0].y][path[0].x].color && !path.some((p) => p.x === c && p.y === r)) {
          path.push({ x: c, y: r });
          audio.beep(440 + path.length * 30, 0.04, 'sine', 0.03);
        }
      }
    };
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') paused = !paused;
    };
    canvas.addEventListener('pointerdown', onPointer);
    canvas.addEventListener('pointermove', onPointer);
    canvas.addEventListener('pointerup', onPointer);
    canvas.addEventListener('pointercancel', onPointer);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (clearT > 0) clearT -= dt;
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 200 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 36 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#050816');
        bg.addColorStop(1, '#121a38');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // path line
        if (path.length > 1) {
          ctx.strokeStyle = COLORS[grid[path[0].y][path[0].x].color];
          ctx.lineWidth = 8;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.shadowColor = ctx.strokeStyle as string;
          ctx.shadowBlur = 12;
          ctx.beginPath();
          path.forEach((p, i) => {
            const c = center(p.x, p.y);
            if (i) ctx.lineTo(c.x, c.y);
            else ctx.moveTo(c.x, c.y);
          });
          ctx.stroke();
          ctx.shadowBlur = 0;
        }

        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++) {
            const d = grid[r][c];
            if (!d.alive) continue;
            const { x, y } = center(c, r);
            const inPath = path.some((p) => p.x === c && p.y === r);
            const rad = inPath ? 17 : 15;
            ctx.fillStyle = COLORS[d.color];
            ctx.shadowColor = COLORS[d.color];
            ctx.shadowBlur = inPath ? 16 : 8;
            ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = 'rgba(255,255,255,.45)';
            ctx.beginPath(); ctx.arc(x - 4, y - 5, 4, 0, Math.PI * 2); ctx.fill();
          }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.8);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 20px system-ui, sans-serif';
          ctx.textAlign = 'center';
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
        ctx.fillText(`L${level} · TARGET ${target}`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = moves <= 5 ? '#f43f5e' : '#fde047';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText(`MOVES ${moves}`, W - 18, 32);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#121a38';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Moves: ${moves}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('DOTS LINK', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Drag across 3+ same-color dots · release to clear · hit the target', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Out of Moves — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `Reached level ${level} · Space / Restart` : 'Press P or Pause to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        canvas.removeEventListener('pointerdown', onPointer);
        canvas.removeEventListener('pointermove', onPointer);
        canvas.removeEventListener('pointerup', onPointer);
        canvas.removeEventListener('pointercancel', onPointer);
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
