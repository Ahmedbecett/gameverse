import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Maze Munch — original GameVerse Studio maze chase.
   Eat all the dots while ghosts hunt you; power pellets turn the tide.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

const COLS = 15;
const ROWS = 11;
const CELL = 40;
const OX = (W - COLS * CELL) / 2;
const OY = (H - ROWS * CELL) / 2 + 8;

/* 0 empty · 1 wall · 2 dot · 3 power */
const LAYOUT = [
  '111111111111111',
  '122222122222221',
  '131112121111321',
  '122222222222221',
  '121121111211221',
  '122222022222221',
  '121121101211221',
  '122222222222221',
  '131122111222321',
  '122222122222221',
  '111111111111111'
];

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let map: number[][] = [];
    let px = 7, py = 5;          // player cell
    let fx = 7.5, fy = 5;        // sub-cell float position
    let dir: [number, number] = [0, 0];
    let nextDir: [number, number] = [0, 0];
    let ghosts: { x: number; y: number; dx: number; dy: number; scared: number; hue: number }[] = [];
    let score = 0, best = bestScore.get('maze-munch');
    let lives = 3, dotsLeft = 0, level = 1, powerT = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const cellAt = (c: number, r: number) => {
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return 1;
      return map[r][c];
    };

    const build = (lv: number) => {
      map = LAYOUT.map((row) => row.split('').map((ch) => (ch === '1' ? 1 : ch === '2' ? 2 : ch === '3' ? 3 : 0)));
      dotsLeft = 0;
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++)
          if (map[r][c] === 2 || map[r][c] === 3) dotsLeft++;
      px = 7; py = 5; fx = 7.5; fy = 5.5;
      dir = [0, 0]; nextDir = [0, 0];
      const gh = Math.min(3, 2 + Math.floor(lv / 3));
      ghosts = Array.from({ length: gh }, (_, i) => ({
        x: i === 0 ? 7 : i === 1 ? 6 : 8,
        y: 1,
        dx: i % 2 === 0 ? 1 : -1,
        dy: 0,
        scared: 0,
        hue: i * 100
      }));
      powerT = 0;
      void lv;
    };

    const reset = () => {
      level = 1; score = 0; lives = 3;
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
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35, col });
      }
      if (particles.length > 140) particles.splice(0, particles.length - 140);
    };

    const canMove = (c: number, r: number) => cellAt(c, r) !== 1;

    const stepPlayer = (dt: number) => {
      const speed = 5.2 * dt * 60 / 60; // cells per second ≈ 5.2
      // try next dir first
      const [ncx, ncy] = [Math.round(fx) + nextDir[0], Math.round(fy) + nextDir[1]];
      if ((nextDir[0] || nextDir[1]) && canMove(ncx, ncy)) {
        // align perpendicular axis before turning
        const alignedX = Math.abs(fx - Math.round(fx)) < 0.15;
        const alignedY = Math.abs(fy - Math.round(fy)) < 0.15;
        if ((nextDir[0] === 0 && alignedX) || (nextDir[1] === 0 && alignedY)) {
          dir = nextDir;
        }
      }
      if (!dir[0] && !dir[1]) return;

      const tx = fx + dir[0] * speed;
      const ty = fy + dir[1] * speed;
      const cellX = Math.round(tx), cellY = Math.round(ty);
      if (canMove(cellX, cellY)) {
        fx = tx; fy = ty;
        // wrap
        if (fx < -0.4) fx = COLS - 0.6;
        if (fx > COLS - 0.6) fx = -0.4;
      } else {
        // snap to cell center and stop
        fx = Math.round(fx); fy = Math.round(fy);
        dir = [0, 0];
      }

      // eat
      const c = Math.round(fx), r = Math.round(fy);
      if (Math.abs(fx - c) < 0.25 && Math.abs(fy - r) < 0.25) {
        const v = cellAt(c, r);
        if (v === 2) {
          map[r][c] = 0;
          dotsLeft--;
          score += 10;
          audio.beep(700, 0.03, 'sine', 0.025);
          hooks.onScore(score);
        } else if (v === 3) {
          map[r][c] = 0;
          dotsLeft--;
          score += 50;
          powerT = 7;
          for (const g of ghosts) g.scared = 7;
          audio.chord([392, 523, 659], 0.1, 'triangle', 0.05);
          hooks.onScore(score);
        }
      }
    };

    const stepGhosts = (dt: number) => {
      for (const g of ghosts) {
        g.scared = Math.max(0, g.scared - dt);
        const speed = (g.scared > 0 ? 2.4 : 3.6 + level * 0.2) * dt;
        // greedy chase at intersections
        const cx = Math.round(g.x), cy = Math.round(g.y);
        const centered = Math.abs(g.x - cx) < 0.12 && Math.abs(g.y - cy) < 0.12;
        if (centered) {
          g.x = cx; g.y = cy;
          const options: [number, number][] = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][])
            .filter(([dx, dy]) => {
              // no reverse unless dead end
              if (dx === -g.dx && dy === -g.dy) return false;
              return canMove(cx + dx, cy + dy);
            });
          const pool = options.length ? options : ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][])
            .filter(([dx, dy]) => canMove(cx + dx, cy + dy));
          if (pool.length) {
            // scared → flee; else chase player
            pool.sort((a, b) => {
              const da = g.scared > 0
                ? -((cx + a[0] - px) ** 2 + (cy + a[1] - py) ** 2)
                : (cx + a[0] - px) ** 2 + (cy + a[1] - py) ** 2;
              const db = g.scared > 0
                ? -((cx + b[0] - px) ** 2 + (cy + b[1] - py) ** 2)
                : (cx + b[0] - px) ** 2 + (cy + b[1] - py) ** 2;
              return da - db;
            });
            // small randomness so they don't lock
            const pick = Math.random() < 0.75 ? pool[0] : pool[(Math.random() * pool.length) | 0];
            g.dx = pick[0];
            g.dy = pick[1];
          }
        }
        const nx = g.x + g.dx * speed;
        const ny = g.y + g.dy * speed;
        if (canMove(Math.round(nx), Math.round(ny))) {
          g.x = nx; g.y = ny;
        } else {
          g.dx = -g.dx; g.dy = -g.dy;
        }
        // wrap
        if (g.x < -0.4) g.x = COLS - 0.6;
        if (g.x > COLS - 0.6) g.x = -0.4;
      }

      // collision
      for (const g of ghosts) {
        if (Math.hypot(g.x - fx, g.y - fy) < 0.6) {
          if (g.scared > 0) {
            score += 200;
            g.x = 7; g.y = 1;
            g.scared = 0;
            burst(OX + g.x * CELL, OY + g.y * CELL, '#22d3ee', 16);
            audio.beep(980, 0.08, 'triangle', 0.05);
            hooks.onScore(score);
          } else {
            lives--;
            shake = 12;
            audio.chord([330, 262, 196], 0.16, 'sawtooth', 0.05);
            if (lives <= 0) {
              ended = true;
              if (score > best) { best = score; bestScore.submit('maze-munch', score); }
              hooks.onScore(score);
              hooks.onEnd(score);
              return;
            }
            fx = 7.5; fy = 5.5;
            px = 7; py = 5;
            dir = [0, 0]; nextDir = [0, 0];
            for (const g2 of ghosts) { g2.x = 7; g2.y = 1; }
            hooks.onScore(score);
          }
        }
      }
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === 'ArrowLeft' || e.key === 'a') nextDir = [-1, 0];
      if (e.key === 'ArrowRight' || e.key === 'd') nextDir = [1, 0];
      if (e.key === 'ArrowUp' || e.key === 'w') nextDir = [0, -1];
      if (e.key === 'ArrowDown' || e.key === 's') nextDir = [0, 1];
      e.preventDefault?.();
    };
    let touchStart: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      touchStart = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e: PointerEvent) => {
      if (!touchStart) return;
      const dx = e.clientX - touchStart.x;
      const dy = e.clientY - touchStart.y;
      touchStart = null;
      if (Math.abs(dx) > Math.abs(dy)) nextDir = dx > 0 ? [1, 0] : [-1, 0];
      else if (Math.abs(dy) > 4) nextDir = dy > 0 ? [0, 1] : [0, -1];
    };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        powerT = Math.max(0, powerT - dt);
        px = Math.round(fx); py = Math.round(fy);
        stepPlayer(dt);
        px = Math.round(fx); py = Math.round(fy);
        stepGhosts(dt);
        if (ended) return;

        if (dotsLeft <= 0) {
          // level clear
          score += 200;
          level++;
          audio.chord([523, 659, 784], 0.14, 'triangle', 0.05);
          build(level);
          hooks.onScore(score);
          if (score > best) best = score;
        }

        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        ctx.fillStyle = '#050510';
        ctx.fillRect(0, 0, W, H);

        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++) {
            const v = map[r][c];
            const x = OX + c * CELL, y = OY + r * CELL;
            if (v === 1) {
              ctx.fillStyle = '#1e1b4b';
              ctx.fillRect(x, y, CELL, CELL);
              ctx.strokeStyle = '#4c1d95';
              ctx.strokeRect(x + 2, y + 2, CELL - 4, CELL - 4);
            } else if (v === 2) {
              ctx.fillStyle = '#fde047';
              ctx.beginPath();
              ctx.arc(x + CELL / 2, y + CELL / 2, 4, 0, Math.PI * 2);
              ctx.fill();
            } else if (v === 3) {
              ctx.fillStyle = '#fde047';
              ctx.shadowColor = '#facc15';
              ctx.shadowBlur = 12;
              ctx.beginPath();
              ctx.arc(x + CELL / 2, y + CELL / 2, 9 + Math.sin(elapsed * 6) * 2, 0, Math.PI * 2);
              ctx.fill();
              ctx.shadowBlur = 0;
            }
          }

        // player
        const pxs = OX + fx * CELL + CELL / 2;
        const pys = OY + fy * CELL + CELL / 2;
        const mouth = Math.sin(elapsed * 14) * 0.35;
        ctx.fillStyle = '#fde047';
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        const facing = dir[0] < 0 ? Math.PI : dir[1] < 0 ? -Math.PI / 2 : dir[1] > 0 ? Math.PI / 2 : 0;
        ctx.moveTo(pxs, pys);
        ctx.arc(pxs, pys, CELL * 0.4, facing + mouth, facing + Math.PI * 2 - mouth);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;

        // ghosts
        for (const g of ghosts) {
          const gx = OX + g.x * CELL + CELL / 2;
          const gy = OY + g.y * CELL + CELL / 2;
          const col = g.scared > 0
            ? (Math.floor(elapsed * 6) % 2 === 0 ? '#1d4ed8' : '#e2e8f0')
            : `hsl(${g.hue} 70% 55%)`;
          ctx.fillStyle = col;
          ctx.shadowColor = col;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(gx, gy - 3, CELL * 0.36, Math.PI, 0);
          ctx.lineTo(gx + CELL * 0.36, gy + CELL * 0.3);
          for (let i = 0; i < 3; i++) {
            ctx.quadraticCurveTo(
              gx + CELL * 0.36 - (i + 0.5) * CELL * 0.24,
              gy + CELL * 0.3 + (i % 2 ? 6 : -2),
              gx + CELL * 0.36 - (i + 1) * CELL * 0.24,
              gy + CELL * 0.3
            );
          }
          ctx.closePath();
          ctx.fill();
          ctx.shadowBlur = 0;
          // eyes
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(gx - 7, gy - 5, 5, 0, Math.PI * 2);
          ctx.arc(gx + 7, gy - 5, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#1e3a8a';
          ctx.beginPath();
          ctx.arc(gx - 7 + g.dx * 2, gy - 5 + g.dy * 2, 2.5, 0, Math.PI * 2);
          ctx.arc(gx + 7 + g.dx * 2, gy - 5 + g.dy * 2, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.35);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 16, 24);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.fillText(`LEVEL ${level} · DOTS ${dotsLeft}`, W / 2, 24);
        ctx.textAlign = 'right';
        ctx.fillStyle = lives <= 1 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText('♥'.repeat(Math.max(0, lives)), W - 16, 24);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 8);
        ctx.restore();
      } else {
        ctx.fillStyle = '#050510';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Lives: ${lives} Dots: ${dotsLeft}`, 20, 30);
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(OX + fx * CELL, OY + fy * CELL, 14, 0, Math.PI * 2); ctx.fill();
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('MAZE MUNCH', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Arrows / swipe to move · eat all dots · power pellets scare ghosts', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Caught — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `Level ${level} · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', key);
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointerup', onUp);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (!started) { if (action === 'jump') started = true; return; }
        if (ended) { if (action === 'jump') reset(); return; }
        if (action === 'left') nextDir = [-1, 0];
        else if (action === 'right') nextDir = [1, 0];
        else if (action === 'jump') nextDir = [0, -1];
      }
    };
  }
};
export default engine;
