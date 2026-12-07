import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Phantom Heist — original GameVerse Studio stealth puzzler.
   Sneak a phantom across a grid past rotating guard cones, grab loot, exit.
   Turn-based movement with real-time guard patrol. Headless-safe canvas/fx. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

const COLS = 12;
const ROWS = 8;
const CELL = 48;
const OX = (W - COLS * CELL) / 2;
const OY = 80;

type Cell = { wall: boolean };
type Guard = { x: number; y: number; dir: number; t: number; fov: number };
type Loot = { x: number; y: number; got: boolean };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let maze: Cell[][] = [];
    let guards: Guard[] = [];
    let loots: Loot[] = [];
    let px = 1, py = 1, exitX = COLS - 2, exitY = ROWS - 2;
    let score = 0, best = bestScore.get('phantom-heist');
    let level = 1, alert = 0, detected = 0;
    let paused = false, ended = false, started = false, won = false;
    let shake = 0, elapsed = 0, stepCd = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 30;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 140) particles.splice(0, particles.length - 140);
    };

    const buildLevel = (lv: number) => {
      maze = Array.from({ length: ROWS }, () =>
        Array.from({ length: COLS }, () => ({ wall: true })));
      // carve rooms with drunkard walk
      let cx = 1, cy = 1;
      maze[cy][cx].wall = false;
      for (let i = 0; i < COLS * ROWS * 4; i++) {
        const d = DIRS[(Math.random() * 4) | 0];
        const nx = cx + d[0], ny = cy + d[1];
        if (nx > 0 && ny > 0 && nx < COLS - 1 && ny < ROWS - 1) {
          cx = nx; cy = ny;
          maze[cy][cx].wall = false;
        }
      }
      // ensure border + open path roughly
      for (let x = 0; x < COLS; x++) { maze[0][x].wall = true; maze[ROWS - 1][x].wall = true; }
      for (let y = 0; y < ROWS; y++) { maze[y][0].wall = true; maze[y][COLS - 1].wall = true; }
      // clear start/exit region
      maze[1][1].wall = false;
      maze[1][2].wall = false;
      maze[2][1].wall = false;
      exitX = COLS - 2; exitY = ROWS - 2;
      maze[exitY][exitX].wall = false;
      maze[exitY - 1][exitX].wall = false;
      maze[exitY][exitX - 1].wall = false;

      px = 1; py = 1;
      guards = [];
      const gCount = Math.min(5, 1 + lv);
      for (let i = 0; i < gCount; i++) {
        let gx = 0, gy = 0, tries = 0;
        do {
          gx = 1 + ((Math.random() * (COLS - 2)) | 0);
          gy = 1 + ((Math.random() * (ROWS - 2)) | 0);
          tries++;
        } while ((maze[gy][gx].wall || (gx === px && gy === py)) && tries < 80);
        guards.push({ x: gx, y: gy, dir: (Math.random() * 4) | 0, t: 0.6 + Math.random(), fov: 1 });
      }
      loots = [];
      const lCount = 3 + Math.min(3, lv);
      for (let i = 0; i < lCount; i++) {
        let lx = 0, ly = 0, tries = 0;
        do {
          lx = 1 + ((Math.random() * (COLS - 2)) | 0);
          ly = 1 + ((Math.random() * (ROWS - 2)) | 0);
          tries++;
        } while ((maze[ly][lx].wall || (lx === px && ly === py)) && tries < 80);
        loots.push({ x: lx, y: ly, got: false });
      }
      alert = 0;
    };

    const reset = () => {
      level = 1; score = 0; detected = 0;
      paused = false; ended = false; started = false; won = false;
      shake = 0; elapsed = 0; stepCd = 0;
      particles = [];
      buildLevel(1);
      hooks.onScore(0);
    };

    const spotted = (): boolean => {
      for (const g of guards) {
        const dx = px - g.x, dy = py - g.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 4.5) continue;
        const ang = Math.atan2(dy, dx);
        const gAng = (g.dir * Math.PI) / 2;
        let diff = ang - gAng;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) < 0.7) {
          // line of sight
          const steps = Math.ceil(dist * 2);
          let blocked = false;
          for (let s = 1; s < steps; s++) {
            const t = s / steps;
            const sx = Math.round(g.x + dx * t);
            const sy = Math.round(g.y + dy * t);
            if (maze[sy]?.[sx]?.wall) { blocked = true; break; }
          }
          if (!blocked) return true;
        }
      }
      return false;
    };

    const move = (d: number) => {
      if (!started || paused || ended || stepCd > 0) return;
      audio.unlock();
      const nx = px + DIRS[d][0];
      const ny = py + DIRS[d][1];
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) return;
      if (maze[ny][nx].wall) {
        audio.beep(140, 0.04, 'square', 0.025);
        return;
      }
      px = nx; py = ny;
      stepCd = 0.12;
      audio.beep(320, 0.03, 'sine', 0.025);

      const loot = loots.find((l) => !l.got && l.x === px && l.y === py);
      if (loot) {
        loot.got = true;
        score += 40 + level * 5;
        audio.beep(720, 0.08, 'sine', 0.045, 990);
        burst(OX + px * CELL + CELL / 2, OY + py * CELL + CELL / 2, '#fde047', 12);
        hooks.onScore(score);
      }

      if (px === exitX && py === exitY) {
        const all = loots.every((l) => l.got);
        const bonus = loots.filter((l) => l.got).length * 20 + (all ? 100 : 0);
        score += bonus;
        level++;
        if (level > 6) {
          won = true;
          ended = true;
          audio.chord([523, 659, 784, 1047], 0.16, 'triangle', 0.05);
          if (score > best) { best = score; bestScore.submit('phantom-heist', score); }
          hooks.onScore(score);
          hooks.onEnd(score);
        } else {
          audio.chord([440, 554, 659], 0.1, 'triangle', 0.045);
          buildLevel(level);
          hooks.onScore(score);
        }
      }
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      const map: Record<string, number> = { ArrowUp: 0, w: 0, ArrowRight: 1, d: 1, ArrowDown: 2, s: 2, ArrowLeft: 3, a: 3 };
      const dir = map[e.key];
      if (dir !== undefined) { move(dir); e.preventDefault?.(); }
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
      const dx = cx - px, dy = cy - py;
      if (Math.abs(dx) + Math.abs(dy) === 1) move(dx === 1 ? 1 : dx === -1 ? 3 : dy === 1 ? 2 : 0);
    };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', pointer);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (stepCd > 0) stepCd -= dt;

        for (const g of guards) {
          g.t -= dt;
          if (g.t <= 0) {
            const open: number[] = [];
            for (let d = 0; d < 4; d++) {
              const nx = g.x + DIRS[d][0], ny = g.y + DIRS[d][1];
              if (!maze[ny]?.[nx]?.wall) open.push(d);
            }
            const fwd = open.filter((d) => d !== (g.dir + 2) % 4);
            const pool = fwd.length ? fwd : open;
            if (pool.length) g.dir = pool[(Math.random() * pool.length) | 0];
            const nx = g.x + DIRS[g.dir][0], ny = g.y + DIRS[g.dir][1];
            if (!maze[ny]?.[nx]?.wall) { g.x = nx; g.y = ny; }
            g.t = Math.max(0.35, 0.85 - level * 0.06);
          }
        }

        if (spotted()) {
          detected++;
          alert = 1;
          shake = 12;
          audio.chord([300, 220, 140], 0.18, 'sawtooth', 0.05);
          burst(OX + px * CELL + CELL / 2, OY + py * CELL + CELL / 2, '#f43f5e', 20);
          if (detected >= 3) {
            ended = true;
            if (score > best) { best = score; bestScore.submit('phantom-heist', score); }
            hooks.onScore(score);
            hooks.onEnd(score);
          } else {
            // teleport back to start
            px = 1; py = 1;
            hooks.onScore(score);
          }
        } else if (alert > 0) alert = Math.max(0, alert - dt);

        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#06060f');
        bg.addColorStop(1, '#12101f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++) {
            const x = OX + c * CELL, y = OY + r * CELL;
            if (maze[r][c].wall) {
              ctx.fillStyle = '#1e1b33';
              ctx.fillRect(x, y, CELL, CELL);
              ctx.strokeStyle = 'rgba(148,163,184,.2)';
              ctx.strokeRect(x + 1, y + 1, CELL - 2, CELL - 2);
            } else {
              ctx.fillStyle = 'rgba(15,23,42,.6)';
              ctx.fillRect(x, y, CELL, CELL);
            }
          }

        // exit
        ctx.fillStyle = 'rgba(34,211,238,.35)';
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 14;
        ctx.fillRect(OX + exitX * CELL + 6, OY + exitY * CELL + 6, CELL - 12, CELL - 12);
        ctx.shadowBlur = 0;

        // loot
        for (const l of loots) {
          if (l.got) continue;
          const lx = OX + l.x * CELL + CELL / 2;
          const ly = OY + l.y * CELL + CELL / 2;
          ctx.fillStyle = '#fde047';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 12;
          ctx.fillRect(lx - 8, ly - 6, 16, 12);
          ctx.fillStyle = '#b45309';
          ctx.fillRect(lx - 8, ly - 6, 16, 4);
          ctx.shadowBlur = 0;
        }

        // guard FOV cones
        for (const g of guards) {
          const gx = OX + g.x * CELL + CELL / 2;
          const gy = OY + g.y * CELL + CELL / 2;
          const gAng = (g.dir * Math.PI) / 2;
          ctx.fillStyle = 'rgba(244,63,94,.22)';
          ctx.beginPath();
          ctx.moveTo(gx, gy);
          ctx.arc(gx, gy, CELL * 3.2, gAng - 0.7, gAng + 0.7);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#f43f5e';
          ctx.shadowColor = '#f43f5e';
          ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.arc(gx, gy, 12, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(gx, gy, 4, 0, Math.PI * 2); ctx.fill();
        }

        // player
        const pxs = OX + px * CELL + CELL / 2;
        const pys = OY + py * CELL + CELL / 2;
        ctx.fillStyle = alert > 0 ? '#f43f5e' : '#a855f7';
        ctx.shadowColor = alert > 0 ? '#f43f5e' : '#a855f7';
        ctx.shadowBlur = 16;
        ctx.beginPath(); ctx.arc(pxs, pys, 14, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath(); ctx.arc(pxs - 4, pys - 3, 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(pxs + 4, pys - 3, 3, 0, Math.PI * 2); ctx.fill();

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 16, 30);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(`LEVEL ${level}/6`, W / 2, 30);
        ctx.textAlign = 'right';
        ctx.fillStyle = detected >= 2 ? '#f43f5e' : '#94a3b8';
        ctx.fillText(`ALERT ${detected}/3`, W - 16, 30);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#12101f';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Level: ${level} Alert: ${detected}`, 20, 30);
        ctx.fillStyle = '#a855f7';
        ctx.beginPath(); ctx.arc(OX + px * CELL + 24, OY + py * CELL + 24, 12, 0, Math.PI * 2); ctx.fill();
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('PHANTOM HEIST', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Arrows / WASD / tap adjacent · grab loot · reach the cyan exit · 3 alerts = caught', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(won ? `Heist Complete — Score ${score}` : paused ? 'Paused' : `Caught! — Score ${score}`, W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(won ? 'Space / Restart for a new job' : paused ? 'Press P or Pause to resume' : 'Space / Restart to try again', W / 2, H / 2 + 26);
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
        const map: Record<string, number> = { up: 0, right: 1, down: 2, left: 3, jump: 1 };
        const d = map[action];
        if (d !== undefined) move(d);
      }
    };
  }
};
export default engine;
