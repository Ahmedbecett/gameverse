import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Sky Salvage — original GameVerse Studio balloon rescue.
   Pop balloons to drop cargo on the truck; avoid the flock.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Balloon = { x: number; y: number; vy: number; r: number; col: string; cargo: boolean; popped: boolean };
type Cargo = { x: number; y: number; vy: number; vx: number; landed: boolean };
type Bird = { x: number; y: number; vx: number; t: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    const truck = { x: W / 2, w: 120 };
    let balloons: Balloon[] = [];
    let cargos: Cargo[] = [];
    let birds: Bird[] = [];
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let score = 0, best = bestScore.get('sky-salvage');
    let delivered = 0, target = 12, misses = 0, wave = 1, spawnT = 1.2;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0;
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];
    const keys = new Set<string>();
    const COLS = ['#f43f5e', '#f59e0b', '#22c55e', '#22d3ee', '#a855f7'];

    const GROUND = H - 50;

    const reset = () => {
      truck.x = W / 2;
      balloons = []; cargos = []; birds = [];
      score = 0; delivered = 0; target = 12; misses = 0; wave = 1; spawnT = 1.2;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0;
      particles = []; floats = []; keys.clear();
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

    const spawnBalloon = () => {
      const cargo = Math.random() < 0.7;
      balloons.push({
        x: 40 + Math.random() * (W - 80),
        y: -30,
        vy: 30 + Math.random() * 30 + wave * 4,
        r: 18 + Math.random() * 8,
        col: COLS[(Math.random() * COLS.length) | 0],
        cargo,
        popped: false
      });
    };

    const pop = (b: Balloon) => {
      if (b.popped) return;
      b.popped = true;
      burst(b.x, b.y, b.col, 14);
      audio.beep(600, 0.06, 'triangle', 0.04);
      if (b.cargo) {
        cargos.push({ x: b.x, y: b.y, vy: 40, vx: 0, landed: false });
        floats.push({ x: b.x, y: b.y, text: 'DROP!', life: 0.5, col: '#fde047' });
      } else {
        score += 5;
        hooks.onScore(score);
      }
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      keys.add(e.key);
      if (e.key === ' ') e.preventDefault?.();
    };
    const keyUp = (e: KeyboardEvent) => keys.delete(e.key);
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      const rect = canvas.getBoundingClientRect();
      const mx = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const my = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      // shoot projectile upward from truck
      const ang = Math.atan2(my - (GROUND - 30), mx - truck.x);
      // direct pop nearest to click
      let nearest: Balloon | null = null;
      let bestD = 60;
      for (const b of balloons) {
        if (b.popped) continue;
        const d = Math.hypot(b.x - mx, b.y - my);
        if (d < bestD) { bestD = d; nearest = b; }
      }
      if (nearest) pop(nearest);
      else {
        // shoot visual
        particles.push({
          x: truck.x, y: GROUND - 30,
          vx: Math.cos(ang) * 500, vy: Math.sin(ang) * 500,
          life: 0.5, col: '#fde047'
        });
        audio.beep(400, 0.04, 'square', 0.03);
      }
      void ang;
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', keyUp);
    canvas.addEventListener('pointerdown', onDown);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        wave = 1 + Math.floor(delivered / 5);

        if (keys.has('ArrowLeft') || keys.has('a')) truck.x -= 300 * dt;
        if (keys.has('ArrowRight') || keys.has('d')) truck.x += 300 * dt;
        truck.x = Math.max(truck.w / 2, Math.min(W - truck.w / 2, truck.x));

        spawnT -= dt;
        if (spawnT <= 0) {
          spawnBalloon();
          if (wave > 2 && Math.random() < 0.3) spawnBalloon();
          spawnT = Math.max(0.8, 1.8 - wave * 0.1);
        }

        // birds
        if (Math.random() < dt * (0.3 + wave * 0.1)) {
          const fromLeft = Math.random() < 0.5;
          birds.push({
            x: fromLeft ? -20 : W + 20,
            y: 50 + Math.random() * (H * 0.5),
            vx: (fromLeft ? 1 : -1) * (80 + Math.random() * 60 + wave * 8),
            t: 0
          });
        }

        for (const b of balloons) {
          if (b.popped) continue;
          b.y += b.vy * dt;
          b.x += Math.sin(elapsed * 2 + b.y * 0.02) * 18 * dt;
          // bird pops balloon
          for (const bird of birds) {
            if (Math.hypot(bird.x - b.x, bird.y - b.y) < 24) {
              if (b.cargo) {
                misses++;
                burst(b.x, b.y, '#f43f5e', 12);
                floats.push({ x: b.x, y: b.y, text: 'LOST', life: 0.6, col: '#f43f5e' });
                audio.beep(180, 0.1, 'square', 0.04);
              }
              b.popped = true;
              b.y = H + 999;
              break;
            }
          }
          if (b.y > H + 40) {
            b.popped = true;
            if (b.cargo) {
              misses++;
              floats.push({ x: b.x, y: H - 60, text: 'MISS', life: 0.6, col: '#f43f5e' });
            }
          }
        }

        for (const c of cargos) {
          if (c.landed) continue;
          c.vy += 500 * dt;
          c.y += c.vy * dt;
          // land on truck
          if (c.y > GROUND - 36 && c.y < GROUND && Math.abs(c.x - truck.x) < truck.w / 2) {
            c.landed = true;
            delivered++;
            score += 100;
            burst(c.x, GROUND - 30, '#34d399', 16);
            audio.chord([659, 784, 988], 0.1, 'triangle', 0.05);
            floats.push({ x: c.x, y: GROUND - 50, text: '+100', life: 0.7, col: '#fde047' });
            hooks.onScore(score);
            if (delivered >= target) {
              score += 300;
              ended = true;
              audio.chord([523, 659, 784, 1047], 0.18, 'triangle', 0.05);
              if (score > best) { best = score; bestScore.submit('sky-salvage', score); }
              hooks.onScore(score);
              hooks.onEnd(score);
              return;
            }
          } else if (c.y > GROUND + 10) {
            c.landed = true;
            c.y = H + 999;
            misses++;
            burst(c.x, GROUND, '#f43f5e', 12);
            audio.beep(160, 0.1, 'sawtooth', 0.04);
            floats.push({ x: c.x, y: GROUND - 20, text: 'SPLAT', life: 0.6, col: '#f43f5e' });
            if (misses >= 5) {
              ended = true;
              if (score > best) { best = score; bestScore.submit('sky-salvage', score); }
              hooks.onScore(score);
              hooks.onEnd(score);
              return;
            }
          }
        }

        for (const bird of birds) {
          bird.x += bird.vx * dt;
          bird.t += dt;
          bird.y += Math.sin(bird.t * 4) * 30 * dt;
        }
        birds = birds.filter((b) => b.x > -40 && b.x < W + 40);
        balloons = balloons.filter((b) => !b.popped && b.y < H + 50);
        cargos = cargos.filter((c) => !c.landed);

        score += Math.floor(dt * 2);
        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 32 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#0ea5e9');
        sky.addColorStop(0.7, '#e0f2fe');
        sky.addColorStop(1, '#fef9c3');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);
        // clouds
        ctx.fillStyle = 'rgba(255,255,255,.8)';
        for (let i = 0; i < 5; i++) {
          const cx = ((i * 173 + elapsed * 12) % (W + 120)) - 60;
          const cy = 40 + ((i * 89) % (H * 0.4));
          ctx.beginPath();
          ctx.ellipse(cx, cy, 50, 18, 0, 0, Math.PI * 2);
          ctx.ellipse(cx + 30, cy - 8, 30, 14, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // ground
        ctx.fillStyle = '#65a30d';
        ctx.fillRect(0, GROUND, W, H - GROUND);
        ctx.fillStyle = '#4d7c0f';
        ctx.fillRect(0, GROUND, W, 6);

        for (const b of balloons) {
          if (b.popped) continue;
          ctx.fillStyle = b.col;
          ctx.shadowColor = b.col;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.ellipse(b.x, b.y, b.r, b.r * 1.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          // string
          ctx.strokeStyle = 'rgba(30,41,59,.5)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(b.x, b.y + b.r * 1.2);
          ctx.lineTo(b.x + 4, b.y + b.r * 1.2 + 20);
          ctx.stroke();
          // cargo box
          if (b.cargo) {
            ctx.fillStyle = '#b45309';
            ctx.fillRect(b.x - 8, b.y + b.r * 1.2 + 14, 16, 14);
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 1;
            ctx.strokeRect(b.x - 8, b.y + b.r * 1.2 + 14, 16, 14);
          }
        }

        for (const c of cargos) {
          if (c.landed) continue;
          ctx.fillStyle = '#b45309';
          ctx.shadowColor = '#92400e';
          ctx.shadowBlur = 8;
          ctx.fillRect(c.x - 12, c.y - 10, 24, 20);
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2;
          ctx.strokeRect(c.x - 12, c.y - 10, 24, 20);
          ctx.shadowBlur = 0;
        }

        for (const bird of birds) {
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(bird.x - 12, bird.y);
          ctx.quadraticCurveTo(bird.x, bird.y - 10, bird.x + 12, bird.y);
          ctx.stroke();
        }

        // truck
        ctx.fillStyle = '#1d4ed8';
        ctx.shadowColor = '#3b82f6';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.roundRect?.(truck.x - truck.w / 2, GROUND - 36, truck.w, 30, 6);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(truck.x + truck.w / 2 - 30, GROUND - 44, 24, 14);
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(truck.x - 30, GROUND - 4, 10, 0, Math.PI * 2);
        ctx.arc(truck.x + 30, GROUND - 4, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.arc(truck.x - 30, GROUND - 4, 4, 0, Math.PI * 2);
        ctx.arc(truck.x + 30, GROUND - 4, 4, 0, Math.PI * 2);
        ctx.fill();

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.35);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.7);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 16px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(f.text, f.x, f.y);
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#0f172a';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#334155';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`DELIVERED ${delivered}/${target} · WAVE ${wave}`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = misses >= 3 ? '#f43f5e' : '#334155';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText(`MISSES ${misses}/5`, W - 18, 32);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(15,23,42,.45)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#0f172a';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Delivered: ${delivered}/${target} Misses: ${misses}`, 20, 30);
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(truck.x - 50, GROUND - 30, 100, 24);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('SKY SALVAGE', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Click balloons to pop · cargo drops on the truck · avoid bird losses · 5 misses = out', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.75)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? (delivered >= target ? `Delivered! — ${score}` : `Rough Day — ${score}`) : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${delivered} boxes · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', key);
        window.removeEventListener('keyup', keyUp);
        canvas.removeEventListener('pointerdown', onDown);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (!started) { if (action === 'jump') started = true; return; }
        if (ended) { if (action === 'jump') reset(); return; }
        if (action === 'left') truck.x = Math.max(truck.w / 2, truck.x - 40);
        else if (action === 'right') truck.x = Math.min(W - truck.w / 2, truck.x + 40);
        else if (action === 'jump') {
          // pop highest cargo balloon
          let target: Balloon | null = null;
          for (const b of balloons) {
            if (!b.popped && b.cargo && (!target || b.y < target.y)) target = b;
          }
          if (target) pop(target);
        }
      }
    };
  }
};
export default engine;
