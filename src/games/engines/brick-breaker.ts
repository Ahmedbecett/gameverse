import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Brick Breaker — original GameVerse Studio paddle classic.
   Smash the wall with angle control; power drops tilt the run.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Brick = { x: number; y: number; w: number; h: number; hp: number; col: string };
type Drop = { x: number; y: number; kind: 'wide' | 'multi' | 'life'; vy: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let paddle = { x: W / 2 - 50, w: 100 };
    let ball = { x: W / 2, y: H - 80, vx: 180, vy: -260 };
    let balls = [ball];
    let bricks: Brick[] = [];
    let drops: Drop[] = [];
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let score = 0, best = bestScore.get('brick-breaker');
    let lives = 3, level = 1;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0;
    let wideT = 0;
    const keys = new Set<string>();

    const COLS = 10;
    const ROWS = 6;
    const BW = (W - 60) / COLS;
    const BH = 22;
    const COLHP = ['#f43f5e', '#f59e0b', '#fde047', '#22c55e', '#22d3ee', '#a855f7'];

    const build = (lv: number) => {
      bricks = [];
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
          if (Math.random() < 0.08 && lv > 1) continue;
          bricks.push({
            x: 30 + c * BW,
            y: 50 + r * (BH + 4),
            w: BW - 4,
            h: BH,
            hp: Math.max(1, Math.ceil((ROWS - r) / 2) - Math.floor(lv / 3)),
            col: COLHP[r]
          });
        }
      balls = [{
        x: W / 2, y: H - 80,
        vx: 180 + lv * 15,
        vy: -260 - lv * 10
      }];
      drops = [];
      wideT = 0;
      paddle.w = 100;
      paddle.x = W / 2 - paddle.w / 2;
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
        const sp = 50 + (i % 4) * 35;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35, col });
      }
      if (particles.length > 150) particles.splice(0, particles.length - 150);
    };

    const launch = (b: { x: number; y: number; vx: number; vy: number }) => {
      const ang = (-90 + (Math.random() * 40 - 20)) * (Math.PI / 180);
      const sp = 300;
      b.vx = Math.cos(ang) * sp;
      b.vy = Math.sin(ang) * sp;
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      const k = e.key;
      if (down) {
        if (ended) { if (k === ' ' || k === 'Enter') reset(); return; }
        if (!started) { if (k === ' ' || k === 'Enter') { started = true; return; } }
        if (k === 'p' || k === 'P') { paused = !paused; return; }
        keys.add(k);
        if (k === ' ' && !started) e.preventDefault?.();
      } else keys.delete(k);
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      const rect = canvas.getBoundingClientRect();
      paddle.x = ((e.clientX - rect.left) * W) / (rect.width || rect.width) - paddle.w / 2;
    };
    const onMove = (e: PointerEvent) => {
      if (ended || paused) return;
      const rect = canvas.getBoundingClientRect();
      paddle.x = ((e.clientX - rect.left) * W) / (rect.width || rect.width) - paddle.w / 2;
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        wideT = Math.max(0, wideT - dt);
        if (wideT <= 0 && paddle.w > 100) {
          paddle.w = 100;
          paddle.x = Math.min(paddle.x, W - paddle.w);
        }

        if (keys.has('ArrowLeft') || keys.has('a')) paddle.x -= 420 * dt;
        if (keys.has('ArrowRight') || keys.has('d')) paddle.x += 420 * dt;
        paddle.x = Math.max(0, Math.min(W - paddle.w, paddle.x));

        for (const b of balls) {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.x < 8) { b.x = 8; b.vx = Math.abs(b.vx); audio.beep(300, 0.03, 'square', 0.025); }
          if (b.x > W - 8) { b.x = W - 8; b.vx = -Math.abs(b.vx); audio.beep(300, 0.03, 'square', 0.025); }
          if (b.y < 8) { b.y = 8; b.vy = Math.abs(b.vy); audio.beep(300, 0.03, 'square', 0.025); }

          // paddle
          if (b.vy > 0 && b.y > H - 36 && b.y < H - 12 && b.x > paddle.x - 6 && b.x < paddle.x + paddle.w + 6) {
            const rel = (b.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
            const ang = -Math.PI / 2 + rel * 1.05;
            const sp = Math.min(480, Math.hypot(b.vx, b.vy) * 1.03);
            b.vx = Math.cos(ang) * sp;
            b.vy = Math.sin(ang) * sp;
            b.y = H - 36;
            audio.beep(520, 0.05, 'triangle', 0.04);
          }

          // bricks
          for (const br of bricks) {
            if (br.hp <= 0) continue;
            if (b.x > br.x && b.x < br.x + br.w && b.y > br.y && b.y < br.y + br.h) {
              br.hp--;
              // reflect on shallow axis
              const overlapL = b.x - br.x;
              const overlapR = br.x + br.w - b.x;
              const overlapT = b.y - br.y;
              const overlapB = br.y + br.h - b.y;
              const minO = Math.min(overlapL, overlapR, overlapT, overlapB);
              if (minO === overlapT || minO === overlapB) b.vy = -b.vy;
              else b.vx = -b.vx;
              if (br.hp <= 0) {
                score += 10 * level;
                burst(br.x + br.w / 2, br.y + br.h / 2, br.col, 10);
                audio.beep(600 + Math.random() * 200, 0.06, 'triangle', 0.04);
                if (Math.random() < 0.12) {
                  const kinds: Drop['kind'][] = ['wide', 'multi', 'life'];
                  drops.push({
                    x: br.x + br.w / 2, y: br.y,
                    kind: kinds[(Math.random() * 3) | 0],
                    vy: 120
                  });
                }
                hooks.onScore(score);
              } else {
                audio.beep(380, 0.04, 'square', 0.03);
              }
              break;
            }
          }
        }

        // drops
        for (const d of drops) {
          d.y += d.vy * dt;
          if (d.y > H - 30 && d.y < H && d.x > paddle.x && d.x < paddle.x + paddle.w) {
            d.y = H + 999;
            if (d.kind === 'wide') {
              wideT = 12;
              paddle.w = 160;
              audio.chord([523, 659], 0.1, 'triangle', 0.045);
            } else if (d.kind === 'multi') {
              const src = balls[0];
              if (src && balls.length < 4) {
                for (let i = 0; i < 2; i++) {
                  balls.push({
                    x: src.x, y: src.y,
                    vx: src.vx * (i ? -0.7 : 0.7),
                    vy: src.vy
                  });
                }
              }
              audio.chord([659, 784], 0.1, 'triangle', 0.045);
            } else {
              lives = Math.min(5, lives + 1);
              audio.chord([784, 988], 0.1, 'triangle', 0.045);
            }
            hooks.onScore(score);
          }
        }
        drops = drops.filter((d) => d.y < H + 20);

        // lost balls
        balls = balls.filter((b) => b.y < H + 30);
        if (!balls.length) {
          lives--;
          if (lives <= 0) {
            ended = true;
            if (score > best) { best = score; bestScore.submit('brick-breaker', score); }
            hooks.onScore(score);
            hooks.onEnd(score);
          } else {
            audio.chord([330, 262], 0.14, 'sawtooth', 0.045);
            balls = [{ x: W / 2, y: H - 80, vx: 0, vy: 0 }];
            launch(balls[0]);
            hooks.onScore(score);
          }
        }

        // level clear
        if (bricks.every((br) => br.hp <= 0)) {
          score += 200;
          audio.chord([523, 659, 784], 0.14, 'triangle', 0.05);
          if (level >= 8) {
            ended = true;
            if (score > best) { best = score; bestScore.submit('brick-breaker', score); }
            hooks.onScore(score);
            hooks.onEnd(score);
          } else {
            level++;
            build(level);
            hooks.onScore(score);
          }
        }

        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0f172a');
        bg.addColorStop(1, '#1e293b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (const br of bricks) {
          if (br.hp <= 0) continue;
          ctx.fillStyle = br.col;
          ctx.shadowColor = br.col;
          ctx.shadowBlur = 6;
          ctx.fillRect(br.x, br.y, br.w, br.h);
          ctx.shadowBlur = 0;
          if (br.hp > 1) {
            ctx.fillStyle = 'rgba(15,23,42,.45)';
            ctx.fillRect(br.x + 4, br.y + 4, br.w - 8, br.h - 8);
          }
        }

        for (const d of drops) {
          if (d.y > H + 20) continue;
          ctx.fillStyle = d.kind === 'wide' ? '#22c55e' : d.kind === 'multi' ? '#22d3ee' : '#f43f5e';
          ctx.shadowColor = ctx.fillStyle as string;
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.roundRect?.(d.x - 14, d.y - 8, 28, 16, 8);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 11px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(d.kind === 'wide' ? 'W' : d.kind === 'multi' ? '×3' : '+♥', d.x, d.y + 1);
        }

        for (const b of balls) {
          ctx.fillStyle = '#f8fafc';
          ctx.shadowColor = '#e2e8f0';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        ctx.fillStyle = wideT > 0 ? '#22c55e' : '#a855f7';
        ctx.shadowColor = wideT > 0 ? '#22c55e' : '#c084fc';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.roundRect?.(paddle.x, H - 26, paddle.w, 14, 7);
        ctx.fill();
        ctx.shadowBlur = 0;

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
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`LEVEL ${level}/8`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = lives <= 1 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText('♥'.repeat(Math.max(0, lives)), W - 18, 32);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Lives: ${lives} Level: ${level}`, 20, 30);
        ctx.fillStyle = '#a855f7';
        ctx.fillRect(paddle.x, H - 26, paddle.w, 14);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('BRICK BREAKER', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Mouse / A-D to move · angle off the paddle · catch W ×3 +♥ drops', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.75)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Out of Balls — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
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
        window.removeEventListener('keyup', key);
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointermove', onMove);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (!started) { if (action === 'jump') started = true; return; }
        if (ended) { if (action === 'jump') reset(); return; }
        if (action === 'left') paddle.x = Math.max(0, paddle.x - 40);
        else if (action === 'right') paddle.x = Math.min(W - paddle.w, paddle.x + 40);
      }
    };
  }
};
export default engine;
