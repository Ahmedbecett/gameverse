import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Lantern Light — original GameVerse Studio stealth-horror maze.
   Guide the lantern bearer to the exit; light radius shrinks as fear grows.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

const COLS = 17;
const ROWS = 11;
const CELL = 40;
const OX = (W - COLS * CELL) / 2;
const OY = (H - ROWS * CELL) / 2 + 6;

const LAYOUT = [
  '11111111111111111',
  '120001000200000E1',
  '10110101101111001',
  '10000100000001001',
  '10111101111101011',
  '10000001000001001',
  '11101111011011011',
  '10001000010000001',
  '10111011110111101',
  '1S000000000000001',
  '11111111111111111'
];

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let map: number[][] = [];   // 1 wall, 0 floor, 2 exit, 3 start
    let px = 1, py = 9;         // cell
    let fx = 1.5, fy = 9.5;     // float
    let dir: [number, number] = [0, 0];
    let nextDir: [number, number] = [0, 0];
    let fear = 0, light = 150;
    let score = 0, best = bestScore.get('lantern-light');
    let level = 1, elapsed = 0, totalT = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, wisps: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    const keys = new Set<string>();

    const build = (lv: number) => {
      map = LAYOUT.map((row) => row.split('').map((ch) => {
        if (ch === '1') return 1;
        if (ch === 'E') return 2;
        if (ch === 'S') return 3;
        return 0;
      }));
      px = 1; py = 9; fx = 1.5; fy = 9.5;
      dir = [0, 0]; nextDir = [0, 0];
      fear = 0; light = 150;
      elapsed = 0; totalT = 0;
      wisps = [];
      level = lv;
      // more wisps at higher levels
      const n = 2 + lv;
      for (let i = 0; i < n; i++) {
        wisps.push({
          x: 4 + ((i * 5) % (COLS - 6)),
          y: 2 + ((i * 3) % (ROWS - 4)),
          vx: (i % 2 ? 1 : -1) * (40 + i * 6),
          vy: (i % 3 ? 1 : -1) * (30 + i * 4),
          life: 1
        });
      }
    };

    const reset = () => {
      level = 1; score = 0;
      paused = false; ended = false; started = false;
      shake = 0; particles = [];
      build(1);
      hooks.onScore(0);
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 40 + (i % 4) * 30;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 140) particles.splice(0, particles.length - 140);
    };

    const cellAt = (c: number, r: number) => {
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return 1;
      return map[r][c];
    };
    const canMove = (c: number, r: number) => cellAt(c, r) !== 1;

    const onWin = () => {
      const pts = 150 * level + Math.max(0, Math.floor((1 - fear) * 100));
      score += pts;
      audio.chord([523, 659, 784, 1047], 0.16, 'triangle', 0.05);
      burst(OX + fx * CELL, OY + fy * CELL, '#fde047', 24);
      shake = 8;
      hooks.onScore(score);
      if (score > best) best = score;
      if (level >= 5) {
        ended = true;
        if (score > best) { best = score; bestScore.submit('lantern-light', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
      } else {
        const lv = level + 1;
        build(lv);
        hooks.onScore(score);
      }
    };

    const stepPlayer = (dt: number) => {
      const speed = 4.8 * dt;
      const [ncx, ncy] = [Math.round(fx) + nextDir[0], Math.round(fy) + nextDir[1]];
      if ((nextDir[0] || nextDir[1]) && canMove(ncx, ncy)) {
        const alignedX = Math.abs(fx - Math.round(fx)) < 0.15;
        const alignedY = Math.abs(fy - Math.round(fy)) < 0.15;
        if ((nextDir[0] === 0 && alignedX) || (nextDir[1] === 0 && alignedY)) dir = nextDir;
      }
      if (!dir[0] && !dir[1]) return;
      const tx = fx + dir[0] * speed;
      const ty = fy + dir[1] * speed;
      if (canMove(Math.round(tx), Math.round(ty))) {
        fx = tx; fy = ty;
      } else {
        fx = Math.round(fx); fy = Math.round(fy);
        dir = [0, 0];
      }
      const c = Math.round(fx), r = Math.round(fy);
      if (Math.abs(fx - c) < 0.2 && Math.abs(fy - r) < 0.2) {
        if (cellAt(c, r) === 2) onWin();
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
        totalT += dt;
        shake = Math.max(0, shake - dt * 16);
        stepPlayer(dt);

        // fear grows in darkness; light shrinks
        fear = Math.min(1, fear + dt * (0.03 + level * 0.012));
        light = 150 - fear * 70 - Math.min(40, level * 6);

        // wisps drain light on contact
        for (const w of wisps) {
          w.x += w.vx * dt;
          w.y += w.vy * dt;
          if (cellAt(Math.round(w.x), Math.round(w.y)) === 1) w.vx *= -1;
          if (w.x < 1 || w.x > COLS - 1) w.vx *= -1;
          if (w.y < 1 || w.y > ROWS - 1) w.vy *= -1;
          if (Math.hypot(w.x - fx, w.y - fy) < 0.8) {
            fear = Math.min(1, fear + 0.12);
            light = Math.max(40, light - 30);
            shake = 8;
            burst(OX + w.x * CELL, OY + w.y * CELL, '#a855f7', 10);
            audio.beep(220, 0.1, 'sawtooth', 0.045);
            // bounce wisp away
            w.vx *= -1; w.vy *= -1;
          }
        }

        if (fear >= 1) {
          ended = true;
          shake = 14;
          audio.chord([280, 210, 140], 0.2, 'sawtooth', 0.05);
          if (score > best) { best = score; bestScore.submit('lantern-light', score); }
          hooks.onScore(score);
          hooks.onEnd(score);
          return;
        }

        score += Math.floor(dt * 5);
        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        ctx.fillStyle = '#030308';
        ctx.fillRect(0, 0, W, H);

        const pxs = OX + fx * CELL + CELL / 2;
        const pys = OY + fy * CELL + CELL / 2;

        // floor + walls (darkened by light radius)
        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++) {
            const v = map[r][c];
            const x = OX + c * CELL, y = OY + r * CELL;
            const cx = x + CELL / 2, cy = y + CELL / 2;
            const d = Math.hypot(cx - pxs, cy - pys);
            const vis = Math.max(0.06, Math.min(1, 1 - d / light));
            if (v === 1) {
              ctx.fillStyle = `rgba(49,46,129,${0.35 + vis * 0.65})`;
              ctx.fillRect(x, y, CELL, CELL);
              ctx.strokeStyle = `rgba(99,102,241,${vis * 0.5})`;
              ctx.strokeRect(x + 1, y + 1, CELL - 2, CELL - 2);
            } else if (v === 2) {
              // exit door
              ctx.fillStyle = `rgba(52,211,153,${0.3 + vis * 0.7})`;
              ctx.shadowColor = '#34d399';
              ctx.shadowBlur = vis * 20;
              ctx.fillRect(x + 6, y + 4, CELL - 12, CELL - 8);
              ctx.shadowBlur = 0;
            } else {
              ctx.fillStyle = `rgba(30,41,59,${0.4 + vis * 0.6})`;
              ctx.fillRect(x, y, CELL, CELL);
            }
          }

        // lantern glow
        const glow = ctx.createRadialGradient(pxs, pys, 8, pxs, pys, light);
        glow.addColorStop(0, 'rgba(253,224,71,0.35)');
        glow.addColorStop(0.5, 'rgba(253,224,71,0.08)');
        glow.addColorStop(1, 'rgba(253,224,71,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(pxs, pys, light, 0, Math.PI * 2);
        ctx.fill();

        // wisps
        for (const w of wisps) {
          const wx = OX + w.x * CELL, wy = OY + w.y * CELL;
          const d = Math.hypot(wx - pxs, wy - pys);
          if (d > light * 1.2) continue;
          ctx.fillStyle = '#a855f7';
          ctx.shadowColor = '#c084fc';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(wx, wy, 9 + Math.sin(elapsed * 8 + w.x) * 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#e9d5ff';
          ctx.beginPath(); ctx.arc(wx - 3, wy - 2, 2, 0, Math.PI * 2); ctx.arc(wx + 3, wy - 2, 2, 0, Math.PI * 2); ctx.fill();
        }

        // player with lantern
        ctx.fillStyle = '#e2e8f0';
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(pxs, pys, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(pxs + (dir[0] || 1) * 8, pys + (dir[1] || 1) * 6, 5, 0, Math.PI * 2);
        ctx.fill();

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        // HUD
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 16, 24);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.fillText(`FLOOR ${level}/5`, W / 2, 24);
        // fear bar
        ctx.fillStyle = 'rgba(148,163,184,.3)';
        ctx.fillRect(W - 150, 14, 130, 12);
        ctx.fillStyle = fear > 0.7 ? '#f43f5e' : fear > 0.4 ? '#f59e0b' : '#34d399';
        ctx.fillRect(W - 150, 14, 130 * (1 - fear), 12);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 11px system-ui, sans-serif';
        ctx.fillText('CALM', W - 150, 40);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 8);
        ctx.restore();
      } else {
        ctx.fillStyle = '#030308';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Fear: ${Math.floor(fear * 100)}% Floor: ${level}`, 20, 30);
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath(); ctx.arc(OX + fx * CELL, OY + fy * CELL, 12, 0, Math.PI * 2); ctx.fill();
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.78)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('LANTERN LIGHT', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Find the green door · avoid purple wisps · fear fills if you linger', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.78)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Darkness Won — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `Floor ${level} · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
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
