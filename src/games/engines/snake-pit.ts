import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Snake Pit — original GameVerse Studio competitive snake arena.
   3 lives, wrap walls off (pit walls kill), poison & golden apples, speed ramp.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

const COLS = 18;
const ROWS = 12;
const CELL = 32;
const OX = (W - COLS * CELL) / 2;
const OY = 84;

type Pt = { x: number; y: number };
type Apple = { x: number; y: number; kind: 'normal' | 'gold' | 'poison' };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let snake: Pt[] = [];
    let dir: Pt = { x: 1, y: 0 };
    let nextDir: Pt = { x: 1, y: 0 };
    let apple: Apple = { x: 10, y: 6, kind: 'normal' };
    let score = 0, best = bestScore.get('snake-pit');
    let lives = 3, combo = 0, grow = 0, speed = 0.14, tick = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const placeApple = () => {
      const kinds: Apple['kind'][] = ['normal', 'normal', 'normal', 'gold', 'poison'];
      const kind = kinds[(Math.random() * kinds.length) | 0];
      let x = 0, y = 0, tries = 0;
      do {
        x = (Math.random() * COLS) | 0;
        y = (Math.random() * ROWS) | 0;
        tries++;
      } while (snake.some((s) => s.x === x && s.y === y) && tries < 80);
      apple = { x, y, kind };
    };

    const reset = () => {
      snake = [{ x: 4, y: 6 }, { x: 3, y: 6 }, { x: 2, y: 6 }];
      dir = { x: 1, y: 0 };
      nextDir = { x: 1, y: 0 };
      score = 0; lives = 3; combo = 0; grow = 0; speed = 0.14; tick = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; particles = [];
      placeApple();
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

    const die = () => {
      lives--;
      combo = 0;
      shake = 12;
      const h = snake[0];
      burst(OX + h.x * CELL + CELL / 2, OY + h.y * CELL + CELL / 2, '#f43f5e', 20);
      if (lives <= 0) {
        ended = true;
        audio.chord([320, 240, 150], 0.22, 'sawtooth', 0.05);
        if (score > best) { best = score; bestScore.submit('snake-pit', score); }
        hooks.onEnd(score);
      } else {
        audio.beep(180, 0.14, 'square', 0.05, 90);
        // reset position keep score
        snake = [{ x: 4, y: 6 }, { x: 3, y: 6 }, { x: 2, y: 6 }];
        dir = { x: 1, y: 0 };
        nextDir = { x: 1, y: 0 };
        grow = 0;
        placeApple();
        hooks.onScore(score);
      }
    };

    const step = () => {
      dir = nextDir;
      const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
      // walls = pit (kill)
      if (head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS) {
        die();
        return;
      }
      if (snake.some((s, i) => i < snake.length - 1 && s.x === head.x && s.y === head.y)) {
        die();
        return;
      }
      snake.unshift(head);
      if (grow > 0) grow--;
      else snake.pop();

      if (head.x === apple.x && head.y === apple.y) {
        const cx = OX + apple.x * CELL + CELL / 2;
        const cy = OY + apple.y * CELL + CELL / 2;
        if (apple.kind === 'poison') {
          score = Math.max(0, score - 30);
          combo = 0;
          audio.beep(140, 0.12, 'sawtooth', 0.045, 80);
          burst(cx, cy, '#a855f7', 14);
          // shrink one
          if (snake.length > 3) snake.pop();
        } else {
          combo++;
          const base = apple.kind === 'gold' ? 30 : 10;
          const pts = base + Math.min(40, combo * 4);
          score += pts;
          grow += apple.kind === 'gold' ? 2 : 1;
          audio.beep(620 + Math.min(combo, 12) * 30, 0.06, 'triangle', 0.045, 880);
          burst(cx, cy, apple.kind === 'gold' ? '#fde047' : '#34d399', 14);
          speed = Math.max(0.07, speed - 0.002);
        }
        placeApple();
        hooks.onScore(score);
      }
    };

    const setDir = (d: Pt) => {
      if (d.x === -dir.x && d.y === -dir.y) return;
      nextDir = d;
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      const map: Record<string, Pt> = {
        ArrowUp: { x: 0, y: -1 }, w: { x: 0, y: -1 },
        ArrowDown: { x: 0, y: 1 }, s: { x: 0, y: 1 },
        ArrowLeft: { x: -1, y: 0 }, a: { x: -1, y: 0 },
        ArrowRight: { x: 1, y: 0 }, d: { x: 1, y: 0 }
      };
      const d = map[e.key];
      if (d) { setDir(d); e.preventDefault?.(); }
    };
    const pointer = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || W);
      const py = ((e.clientY - rect.top) * H) / (rect.height || H);
      const cx = Math.floor((px - OX) / CELL);
      const cy = Math.floor((py - OY) / CELL);
      const head = snake[0];
      const dx = cx - head.x, dy = cy - head.y;
      if (Math.abs(dx) > Math.abs(dy)) setDir({ x: Math.sign(dx), y: 0 });
      else setDir({ x: 0, y: Math.sign(dy) });
    };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', pointer);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        tick += dt;
        if (tick >= speed) {
          tick = 0;
          step();
        }
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#050816');
        bg.addColorStop(1, '#0f1a33');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // board
        for (let y = 0; y < ROWS; y++)
          for (let x = 0; x < COLS; x++) {
            ctx.fillStyle = (x + y) % 2 === 0 ? 'rgba(30,41,59,.8)' : 'rgba(15,23,42,.8)';
            ctx.fillRect(OX + x * CELL, OY + y * CELL, CELL, CELL);
          }
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 3;
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 12;
        ctx.strokeRect(OX, OY, COLS * CELL, ROWS * CELL);
        ctx.shadowBlur = 0;

        // apple
        const ac = apple.kind === 'gold' ? '#fde047' : apple.kind === 'poison' ? '#a855f7' : '#34d399';
        ctx.fillStyle = ac;
        ctx.shadowColor = ac;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(OX + apple.x * CELL + CELL / 2, OY + apple.y * CELL + CELL / 2, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        if (apple.kind === 'poison') {
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 12px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('!', OX + apple.x * CELL + CELL / 2, OY + apple.y * CELL + CELL / 2);
        }

        // snake
        snake.forEach((s, i) => {
          const t = 1 - i / snake.length;
          ctx.fillStyle = i === 0 ? '#22d3ee' : `rgba(56,189,248,${0.35 + t * 0.55})`;
          if (i === 0) {
            ctx.shadowColor = '#22d3ee';
            ctx.shadowBlur = 14;
          }
          const pad = i === 0 ? 2 : 4;
          ctx.beginPath();
          ctx.roundRect
            ? ctx.roundRect(OX + s.x * CELL + pad, OY + s.y * CELL + pad, CELL - pad * 2, CELL - pad * 2, 6)
            : ctx.rect(OX + s.x * CELL + pad, OY + s.y * CELL + pad, CELL - pad * 2, CELL - pad * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          if (i === 0) {
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(OX + s.x * CELL + CELL / 2 + dir.x * 5, OY + s.y * CELL + CELL / 2 + dir.y * 5, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        });

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.35);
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
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText(`BEST ${best}`, W / 2, 30);
        ctx.textAlign = 'right';
        ctx.fillStyle = lives <= 1 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText('♥'.repeat(Math.max(0, lives)), W - 18, 32);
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
        ctx.fillStyle = '#0f1a33';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Lives: ${lives}`, 20, 30);
        ctx.fillStyle = '#22d3ee';
        for (const s of snake) ctx.fillRect(OX + s.x * CELL + 4, OY + s.y * CELL + 4, CELL - 8, CELL - 8);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('SNAKE PIT', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Arrows / WASD / tap direction · walls and self kill · 3 lives', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Game Over — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Space / Restart to slither again' : 'Press P or Pause to resume', W / 2, H / 2 + 26);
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
        if (action === 'jump') { if (!started) started = true; else setDir({ x: 0, y: -1 }); }
        if (action === 'left') setDir({ x: -1, y: 0 });
        if (action === 'right') setDir({ x: 1, y: 0 });
      }
    };
  }
};
export default engine;
