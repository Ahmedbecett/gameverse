import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Labyrinth Escape — original GameVerse Studio maze puzzle.
   Recursive-backtracker mazes, key & door, patrolling sentries, timer bonus.
   Defensive canvas/fx checks preserve headless unit-test compatibility. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

const COLS = 15;
const ROWS = 11;
const CELL = Math.min(Math.floor((W - 40) / COLS), Math.floor((H - 120) / ROWS));
const OX = (W - COLS * CELL) / 2;
const OY = 76;

type Cell = { walls: [boolean, boolean, boolean, boolean]; visited: boolean }; // N E S W
type Sentry = { x: number; y: number; dir: number; t: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let maze: Cell[][] = [];
    let px = 0, py = 0; // player cell
    let pfx = 0, pfy = 0; // pixel offset for smooth move
    let moveTarget: [number, number] | null = null;
    let keyCell: [number, number] = [0, 0];
    let hasKey = false;
    let exitCell: [number, number] = [COLS - 1, ROWS - 1];
    let sentries: Sentry[] = [];
    let score = 0, best = bestScore.get('labyrinth-escape');
    let timeLeft = 60, elapsed = 0, level = 1;
    let paused = false, ended = false, started = false, won = false;
    let shake = 0, reveal = 0;
    let sparks: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const DIRS = [
      [0, -1], // N
      [1, 0],  // E
      [0, 1],  // S
      [-1, 0]  // W
    ];
    const OPP = [2, 3, 0, 1];

    const buildMaze = (lv: number) => {
      maze = Array.from({ length: ROWS }, () =>
        Array.from({ length: COLS }, () => ({ walls: [true, true, true, true] as [boolean, boolean, boolean, boolean], visited: false })));
      // recursive backtracker
      const stack: [number, number][] = [[0, 0]];
      maze[0][0].visited = true;
      while (stack.length) {
        const [cx, cy] = stack[stack.length - 1];
        const opts: number[] = [];
        for (let d = 0; d < 4; d++) {
          const nx = cx + DIRS[d][0], ny = cy + DIRS[d][1];
          if (nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS && !maze[ny][nx].visited) opts.push(d);
        }
        if (!opts.length) { stack.pop(); continue; }
        const d = opts[(Math.random() * opts.length) | 0];
        const nx = cx + DIRS[d][0], ny = cy + DIRS[d][1];
        maze[cy][cx].walls[d] = false;
        maze[ny][nx].walls[OPP[d]] = false;
        maze[ny][nx].visited = true;
        stack.push([nx, ny]);
      }
      // braid: remove some dead-ends for loops
      const braid = Math.min(18, 8 + lv * 3);
      for (let i = 0; i < braid; i++) {
        const x = 1 + ((Math.random() * (COLS - 2)) | 0);
        const y = 1 + ((Math.random() * (ROWS - 2)) | 0);
        const d = (Math.random() * 4) | 0;
        maze[y][x].walls[d] = false;
        maze[y + DIRS[d][1]][x + DIRS[d][0]].walls[OPP[d]] = false;
      }
      px = 0; py = 0; pfx = 0; pfy = 0; moveTarget = null;
      hasKey = false;
      keyCell = [COLS - 2 - ((Math.random() * 3) | 0), ROWS - 1 - ((Math.random() * 2) | 0)];
      exitCell = [COLS - 1, ROWS - 1];
      sentries = [];
      const sCount = Math.min(5, 1 + lv);
      for (let i = 0; i < sCount; i++) {
        sentries.push({
          x: 2 + ((Math.random() * (COLS - 3)) | 0),
          y: 2 + ((Math.random() * (ROWS - 3)) | 0),
          dir: (Math.random() * 4) | 0,
          t: 0.4
        });
      }
      timeLeft = Math.max(35, 62 - lv * 4);
      reveal = 0;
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

    const reset = () => {
      level = 1; score = 0; elapsed = 0; won = false;
      paused = false; ended = false; started = false;
      shake = 0;
      sparks = [];
      buildMaze(1);
      hooks.onScore(0);
    };

    const tryMove = (d: number) => {
      if (!started || paused || ended || moveTarget) return;
      if (maze[py][px].walls[d]) {
        audio.unlock();
        audio.beep(140, 0.04, 'square', 0.025);
        shake = 3;
        return;
      }
      const nx = px + DIRS[d][0], ny = py + DIRS[d][1];
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) return;
      moveTarget = [nx, ny];
      audio.unlock();
      audio.beep(320, 0.04, 'triangle', 0.03);
    };

    const onArrive = () => {
      if (!moveTarget) return;
      px = moveTarget[0];
      py = moveTarget[1];
      moveTarget = null;
      if (px === keyCell[0] && py === keyCell[1] && !hasKey) {
        hasKey = true;
        score += 80;
        audio.beep(660, 0.1, 'sine', 0.05, 990);
        burst(OX + px * CELL + CELL / 2, OY + py * CELL + CELL / 2, '#fde047', 14);
        hooks.onScore(score);
      }
      if (px === exitCell[0] && py === exitCell[1]) {
        if (hasKey) {
          won = true;
          const bonus = Math.floor(timeLeft) * 15 + level * 100;
          score += bonus;
          audio.chord([523, 659, 784, 1047], 0.16, 'triangle', 0.05);
          burst(OX + px * CELL + CELL / 2, OY + py * CELL + CELL / 2, '#22d3ee', 26);
          if (score > best) { best = score; bestScore.submit('labyrinth-escape', score); }
          hooks.onScore(score);
          hooks.onEnd(score);
        } else {
          audio.beep(200, 0.08, 'square', 0.04);
          shake = 5;
        }
      }
    };

    const die = () => {
      ended = true;
      shake = 12;
      audio.chord([300, 220, 140], 0.22, 'sawtooth', 0.05);
      burst(OX + px * CELL + CELL / 2, OY + py * CELL + CELL / 2, '#f43f5e', 22);
      if (score > best) { best = score; bestScore.submit('labyrinth-escape', score); }
      hooks.onEnd(score);
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      const map: Record<string, number> = { ArrowUp: 0, w: 0, ArrowRight: 1, d: 1, ArrowDown: 2, s: 2, ArrowLeft: 3, a: 3 };
      const dir = map[e.key];
      if (dir !== undefined) { tryMove(dir); e.preventDefault?.(); }
    };
    const pointer = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      const pxs = ((e.clientX - rect.left) * W) / (rect.width || W);
      const pys = ((e.clientY - rect.top) * H) / (rect.height || H);
      const cx = Math.floor((pxs - OX) / CELL);
      const cy = Math.floor((pys - OY) / CELL);
      if (cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS) return;
      const dx = cx - px, dy = cy - py;
      if (Math.abs(dx) + Math.abs(dy) !== 1) return;
      tryMove(dx === 1 ? 1 : dx === -1 ? 3 : dy === 1 ? 2 : 0);
    };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', pointer);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        timeLeft -= dt;
        shake = Math.max(0, shake - dt * 16);
        if (reveal > 0) reveal -= dt;
        if (timeLeft <= 0) { timeLeft = 0; die(); }

        // smooth player move
        if (moveTarget) {
          const tx = moveTarget[0] * CELL, ty = moveTarget[1] * CELL;
          pfx += (tx - pfx) * Math.min(1, dt * 14);
          pfy += (ty - pfy) * Math.min(1, dt * 14);
          if (Math.abs(tx - pfx) < 2 && Math.abs(ty - pfy) < 2) { pfx = tx; pfy = ty; onArrive(); }
        } else {
          pfx = px * CELL;
          pfy = py * CELL;
        }

        // sentries
        for (const s of sentries) {
          s.t -= dt;
          if (s.t <= 0) {
            const open: number[] = [];
            for (let d = 0; d < 4; d++) {
              const nx = s.x + DIRS[d][0], ny = s.y + DIRS[d][1];
              if (nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS && !maze[s.y][s.x].walls[d]) open.push(d);
            }
            // prefer not reversing
            const fwd = open.filter((d) => d !== OPP[s.dir]);
            const pool = fwd.length ? fwd : open;
            if (pool.length) s.dir = pool[(Math.random() * pool.length) | 0];
            const nx = s.x + DIRS[s.dir][0], ny = s.y + DIRS[s.dir][1];
            if (nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS) { s.x = nx; s.y = ny; }
            s.t = Math.max(0.25, 0.55 - level * 0.04);
          }
          if (s.x === px && s.y === py && !moveTarget) die();
          if (moveTarget && s.x === moveTarget[0] && s.y === moveTarget[1]) die();
        }

        for (const sp of sparks) { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 180 * dt; sp.life -= dt; }
        sparks = sparks.filter((sp) => sp.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#050816');
        bg.addColorStop(1, '#0f1a38');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // floor
        ctx.fillStyle = 'rgba(30,41,59,.85)';
        ctx.fillRect(OX, OY, COLS * CELL, ROWS * CELL);

        // key
        if (!hasKey) {
          const kx = OX + keyCell[0] * CELL + CELL / 2;
          const ky = OY + keyCell[1] * CELL + CELL / 2;
          ctx.fillStyle = '#fde047';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 14;
          ctx.beginPath(); ctx.arc(kx, ky, 7, 0, Math.PI * 2); ctx.fill();
          ctx.fillRect(kx + 4, ky - 2, 12, 4);
          ctx.fillRect(kx + 12, ky - 2, 3, 7);
          ctx.shadowBlur = 0;
        }

        // exit
        const ex = OX + exitCell[0] * CELL + CELL / 2;
        const ey = OY + exitCell[1] * CELL + CELL / 2;
        ctx.strokeStyle = hasKey ? '#22d3ee' : '#64748b';
        ctx.lineWidth = 3;
        ctx.shadowColor = hasKey ? '#22d3ee' : 'transparent';
        ctx.shadowBlur = hasKey ? 14 : 0;
        ctx.strokeRect(ex - 14, ey - 16, 28, 32);
        ctx.shadowBlur = 0;
        if (hasKey) {
          ctx.fillStyle = 'rgba(34,211,238,.25)';
          ctx.fillRect(ex - 12, ey - 14, 24, 28);
        }

        // walls
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.shadowColor = '#0ea5e9';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        for (let y = 0; y < ROWS; y++)
          for (let x = 0; x < COLS; x++) {
            const c = maze[y][x];
            const cx = OX + x * CELL, cy = OY + y * CELL;
            if (c.walls[0]) { ctx.moveTo(cx, cy); ctx.lineTo(cx + CELL, cy); }
            if (c.walls[1]) { ctx.moveTo(cx + CELL, cy); ctx.lineTo(cx + CELL, cy + CELL); }
            if (c.walls[2]) { ctx.moveTo(cx, cy + CELL); ctx.lineTo(cx + CELL, cy + CELL); }
            if (c.walls[3]) { ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + CELL); }
          }
        ctx.stroke();
        ctx.shadowBlur = 0;

        // sentries
        for (const s of sentries) {
          const sx = OX + s.x * CELL + CELL / 2;
          const sy = OY + s.y * CELL + CELL / 2;
          ctx.fillStyle = '#f43f5e';
          ctx.shadowColor = '#f43f5e';
          ctx.shadowBlur = 12;
          ctx.beginPath(); ctx.arc(sx, sy, CELL * 0.28, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(sx, sy, 4, 0, Math.PI * 2); ctx.fill();
        }

        // player
        const mx = OX + pfx + CELL / 2;
        const my = OY + pfy + CELL / 2;
        ctx.fillStyle = '#22d3ee';
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 16;
        ctx.beginPath(); ctx.arc(mx, my, CELL * 0.3, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(mx - 4, my - 3, 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(mx + 4, my - 3, 3, 0, Math.PI * 2); ctx.fill();

        for (const sp of sparks) {
          ctx.globalAlpha = Math.max(0, sp.life / 0.4);
          ctx.fillStyle = sp.col;
          ctx.beginPath(); ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = timeLeft < 12 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText(`⏱ ${timeLeft.toFixed(1)}s`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = hasKey ? '#fde047' : '#64748b';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText(hasKey ? '🔑 KEY' : '🔑 —', W - 18, 32);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`L${level} · BEST ${best}`, 18, 54);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#080e24';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score}  Time: ${timeLeft.toFixed(1)}`, 20, 30);
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath(); ctx.arc(OX + pfx + CELL / 2, OY + pfy + CELL / 2, 10, 0, Math.PI * 2); ctx.fill();
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('LABYRINTH ESCAPE', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Arrows / WASD / tap adjacent cell · grab the key · reach the exit', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        const title = won ? `Escaped! — Score ${score}` : paused ? 'Paused' : `Caught! — Score ${score}`;
        ctx.fillText(title, W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(won ? 'Tap or press Space / Restart for a deeper maze' : paused ? 'Press P or Pause to resume' : 'Tap or press Space / Restart to try again', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', key);
        canvas.removeEventListener('pointerdown', pointer);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        const map: Record<string, number> = { up: 0, right: 1, down: 2, left: 3, jump: 0 };
        const d = map[action];
        if (d !== undefined) tryMove(d);
      }
    };
  }
};
export default engine;
