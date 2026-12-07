import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Pipe Dreams — original GameVerse Studio flow puzzle.
   Rotate pipe tiles to connect source to drain before the water timer runs dry.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Kind = 'empty' | 'straight' | 'corner' | 'tee' | 'source' | 'drain';

const COLS = 8;
const ROWS = 6;
const CELL = 54;
const OX = (W - COLS * CELL) / 2;
const OY = 90;

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let grid: { kind: Kind; rot: number; open: boolean }[][] = [];
    let src = { x: 0, y: 0 };
    let drain = { x: COLS - 1, y: ROWS - 1 };
    let flow: { x: number; y: number }[] = [];
    let connected = false;
    let moves = 0, maxMoves = 28, score = 0, best = bestScore.get('pipe-dreams');
    let level = 1, water = 100;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    // exits in local rot=0
    const exits = (kind: Kind, rot: number): number[] => {
      const base: number[] =
        kind === 'straight' ? [1, 3] :
        kind === 'corner' ? [0, 1] :
        kind === 'tee' ? [0, 1, 3] :
        kind === 'source' ? [1] :
        kind === 'drain' ? [1, 3] :
        [];
      return base.map((d) => (d + rot) % 4);
    };

    const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

    const trace = () => {
      flow = [];
      let x = src.x, y = src.y, dir = 1;
      const seen = new Set<string>();
      for (let i = 0; i < COLS * ROWS * 2; i++) {
        const key = `${x},${y},${dir}`;
        if (seen.has(key)) break;
        seen.add(key);
        if (x < 0 || y < 0 || x >= COLS || y >= ROWS) break;
        flow.push({ x, y });
        grid[y][x].open = true;
        const cell = grid[y][x];
        const ex = exits(cell.kind, cell.rot);
        const entry = (dir + 2) % 4;
        if (cell.kind !== 'source' && !ex.includes(entry)) break;
        let out: number | undefined;
        if (cell.kind === 'source') out = ex.find((d) => d !== entry) ?? ex[0];
        else out = ex.find((d) => d !== entry);
        if (out === undefined) break;
        dir = out;
        const nx = x + DIRS[dir][0], ny = y + DIRS[dir][1];
        if (nx === drain.x && ny === drain.y) {
          flow.push({ x: nx, y: ny });
          return true;
        }
        x = nx; y = ny;
      }
      // mark unvisited
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
          if (!(c === src.x && r === src.y)) grid[r][c].open = false;
        }
      // re-mark flow
      for (const f of flow) grid[f.y][f.x].open = true;
      return false;
    };

    const build = (lv: number) => {
      grid = Array.from({ length: ROWS }, () =>
        Array.from({ length: COLS }, () => ({ kind: 'empty' as Kind, rot: 0, open: false })));
      src = { x: 0, y: (Math.random() * ROWS) | 0 };
      drain = { x: COLS - 1, y: (Math.random() * ROWS) | 0 };
      grid[src.y][src.x] = { kind: 'source', rot: 0, open: true };
      grid[drain.y][drain.x] = { kind: 'drain', rot: 0, open: false };

      // fill with pipes
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++) {
          if ((x === src.x && y === src.y) || (x === drain.x && y === drain.y)) continue;
          const r = Math.random();
          if (r < 0.4) grid[y][x] = { kind: 'straight', rot: (Math.random() * 4) | 0, open: false };
          else if (r < 0.75) grid[y][x] = { kind: 'corner', rot: (Math.random() * 4) | 0, open: false };
          else if (r < 0.9) grid[y][x] = { kind: 'tee', rot: (Math.random() * 4) | 0, open: false };
          else grid[y][x] = { kind: 'empty', rot: 0, open: false };
        }

      maxMoves = Math.max(20, 32 - lv * 2);
      moves = 0;
      water = 100;
      connected = false;
      flow = [];
      // scramble
      for (let i = 0; i < 10 + lv * 2; i++) {
        const rx = (Math.random() * COLS) | 0;
        const ry = (Math.random() * ROWS) | 0;
        const c = grid[ry][rx];
        if (c.kind === 'straight' || c.kind === 'corner' || c.kind === 'tee')
          c.rot = (c.rot + 1 + ((Math.random() * 3) | 0)) % 4;
      }
      grid[src.y][src.x].rot = 0;
      if (src.x < COLS - 1) grid[src.y][src.x + 1] = { kind: 'straight', rot: 1, open: false };
    };

    const reset = () => {
      level = 1; score = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0;
      particles = [];
      build(1);
      hooks.onScore(0);
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 30;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 140) particles.splice(0, particles.length - 140);
    };

    const onWin = () => {
      connected = true;
      const pts = 80 * level + Math.max(0, maxMoves - moves) * 15;
      score += pts;
      audio.chord([523, 659, 784, 1047], 0.14, 'triangle', 0.05);
      burst(OX + drain.x * CELL + CELL / 2, OY + drain.y * CELL + CELL / 2, '#22d3ee', 24);
      hooks.onScore(score);
      if (score > best) { best = score; bestScore.submit('pipe-dreams', score); }
      if (level >= 6) {
        ended = true;
        hooks.onEnd(score);
      } else {
        setTimeout(() => {
          if (!ended && !paused) {
            level++;
            build(level);
            hooks.onScore(score);
          }
        }, 650);
      }
    };

    const onPointer = (e: PointerEvent) => {
      if (e.type !== 'pointerdown') return;
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused || connected) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const py = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      const c = Math.floor((px - OX) / CELL);
      const r = Math.floor((py - OY) / CELL);
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return;
      const cell = grid[r][c];
      if (cell.kind === 'empty' || cell.kind === 'source') return;
      cell.rot = (cell.rot + 1) % 4;
      moves++;
      audio.beep(400 + (moves % 6) * 40, 0.05, 'triangle', 0.035);
      if (trace()) onWin();
      else if (moves >= maxMoves) {
        ended = true;
        audio.chord([330, 262, 196], 0.18, 'sawtooth', 0.05);
        if (score > best) { best = score; bestScore.submit('pipe-dreams', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
      }
      hooks.onScore(score);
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
      if (!paused && !ended && started && !connected) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        // slow drain while not connected
        water = Math.max(0, water - dt * (1.5 + level * 0.4));
        if (water <= 0) {
          ended = true;
          audio.chord([330, 262, 196], 0.18, 'sawtooth', 0.05);
          if (score > best) { best = score; bestScore.submit('pipe-dreams', score); }
          hooks.onScore(score);
          hooks.onEnd(score);
        }
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#041018');
        bg.addColorStop(1, '#0c1a2e');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        const isFlow = (x: number, y: number) => flow.some((f) => f.x === x && f.y === y);

        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++) {
            const cell = grid[r][c];
            const x = OX + c * CELL, y = OY + r * CELL;
            const on = isFlow(c, r);
            ctx.fillStyle = on ? 'rgba(34,211,238,.1)' : 'rgba(15,23,42,.75)';
            ctx.fillRect(x, y, CELL, CELL);
            ctx.strokeStyle = 'rgba(148,163,184,.25)';
            ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);

            if (cell.kind === 'empty') continue;
            const cx = x + CELL / 2, cy = y + CELL / 2;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate((cell.rot * Math.PI) / 2);

            if (cell.kind === 'source') {
              ctx.fillStyle = '#fde047';
              ctx.shadowColor = '#facc15';
              ctx.shadowBlur = 14;
              ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
              ctx.shadowBlur = 0;
              ctx.fillStyle = '#0f172a';
              ctx.font = 'bold 14px system-ui, sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('S', 0, 1);
            } else if (cell.kind === 'drain') {
              const col = connected ? '#22d3ee' : '#64748b';
              ctx.strokeStyle = col;
              ctx.lineWidth = 4;
              ctx.shadowColor = col;
              ctx.shadowBlur = connected ? 16 : 0;
              ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.stroke();
              ctx.shadowBlur = 0;
              ctx.fillStyle = col;
              ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
            } else {
              const pipeCol = on ? '#22d3ee' : '#94a3b8';
              ctx.strokeStyle = pipeCol;
              ctx.lineWidth = 10;
              ctx.lineCap = 'round';
              if (on) { ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 12; }
              ctx.beginPath();
              if (cell.kind === 'straight') {
                ctx.moveTo(-22, 0); ctx.lineTo(22, 0);
              } else if (cell.kind === 'corner') {
                ctx.moveTo(-22, 0); ctx.lineTo(0, 0); ctx.lineTo(0, -22);
              } else if (cell.kind === 'tee') {
                ctx.moveTo(-22, 0); ctx.lineTo(0, 0); ctx.lineTo(0, -22);
                ctx.moveTo(0, 0); ctx.lineTo(22, 0);
              }
              ctx.stroke();
              ctx.shadowBlur = 0;
              // flanges
              ctx.strokeStyle = on ? '#e0f2fe' : '#64748b';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.moveTo(-22, -6); ctx.lineTo(-22, 6);
              ctx.moveTo(22, -6); ctx.lineTo(22, 6);
              if (cell.kind !== 'straight') ctx.moveTo(-6, -22); ctx.lineTo(6, -22);
              ctx.stroke();
            }
            ctx.restore();
          }

        // water dots along flow
        if (flow.length > 1 && !connected) {
          const t = (elapsed * 3) % flow.length;
          const fi = Math.floor(t);
          const f = flow[fi];
          if (f) {
            ctx.fillStyle = '#38bdf8';
            ctx.shadowColor = '#22d3ee';
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.arc(OX + f.x * CELL + CELL / 2, OY + f.y * CELL + CELL / 2, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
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
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`LEVEL ${level}/6`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = moves >= maxMoves - 3 ? '#f43f5e' : '#fde047';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText(`TURNS ${moves}/${maxMoves}`, W - 18, 32);
        // water bar
        ctx.fillStyle = 'rgba(148,163,184,.25)';
        ctx.fillRect(18, 44, W - 36, 10);
        ctx.fillStyle = water > 30 ? '#22d3ee' : '#f43f5e';
        ctx.fillRect(18, 44, (W - 36) * (water / 100), 10);
        if (connected) {
          ctx.textAlign = 'center';
          ctx.fillStyle = '#22d3ee';
          ctx.font = 'bold 22px system-ui, sans-serif';
          ctx.fillText('FLOW CONNECTED!', W / 2, OY - 12);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#0c1a2e';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Turns: ${moves}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('PIPE DREAMS', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Tap pipes to rotate · connect S to the drain · watch the water', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Flow Failed — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Space / Restart to replumb' : 'Press P or Pause to resume', W / 2, H / 2 + 26);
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
