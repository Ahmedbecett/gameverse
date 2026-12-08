import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Rocket Ride — original GameVerse Studio vertical flyer.
   Thread the rocket through canyon gates, manage fuel, grab star canisters.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Gate = { y: number; gapX: number; gapW: number; passed: boolean; star: boolean; starGot: boolean };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let rx = W / 2, ry = H * 0.7, vy = 0;
    let gates: Gate[] = [];
    let fuel = 100, score = 0, best = bestScore.get('rocket-ride');
    let dist = 0, speed = 130, spawnT = 1.2, lives = 3;
    let paused = false, ended = false, started = false, thrusting = false;
    let shake = 0, elapsed = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const reset = () => {
      rx = W / 2; ry = H * 0.7; vy = 0;
      gates = [];
      fuel = 100; score = 0; dist = 0; speed = 130; spawnT = 1.2; lives = 3;
      paused = false; ended = false; started = false; thrusting = false;
      shake = 0; elapsed = 0;
      particles = [];
      hooks.onScore(0);
      spawnT = 0.8;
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

    const spawnGate = () => {
      const gapW = Math.max(110, 170 - dist * 0.02);
      gates.push({
        y: -60,
        gapX: 80 + Math.random() * (W - 160 - gapW),
        gapW,
        passed: false,
        star: Math.random() < 0.4,
        starGot: false
      });
    };

    const hit = () => {
      lives--;
      shake = 14;
      burst(rx, ry, '#f43f5e', 22);
      audio.chord([300, 220, 150], 0.18, 'sawtooth', 0.05);
      if (lives <= 0) {
        ended = true;
        if (score > best) { best = score; bestScore.submit('rocket-ride', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
      } else {
        ry = H * 0.7;
        vy = 0;
        fuel = Math.max(fuel, 50);
        hooks.onScore(score);
      }
    };

    const setThrust = (on: boolean) => {
      thrusting = on && !ended && !paused && started;
      if (on) audio.unlock();
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      if (down) {
        if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
        if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
        if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
        if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') {
          setThrust(true);
          e.preventDefault?.();
        }
        if (e.key === 'ArrowLeft' || e.key === 'a') rx = Math.max(24, rx - 34);
        if (e.key === 'ArrowRight' || e.key === 'd') rx = Math.min(W - 24, rx + 34);
      } else {
        if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') setThrust(false);
      }
    };
    const onDown = (e: PointerEvent) => {
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      const rect = canvas.getBoundingClientRect();
      const rel = (e.clientX - rect.left) / (rect.width || rect.width);
      if (rel < 0.3) rx = Math.max(24, rx - 36);
      else if (rel > 0.7) rx = Math.min(W - 24, rx + 36);
      setThrust(true);
    };
    const onUp = () => setThrust(false);
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        speed = Math.min(260, 130 + dist * 0.03);
        dist += speed * dt;
        score += Math.floor(speed * dt * 0.4);

        if (thrusting && fuel > 0) {
          vy -= 780 * dt;
          fuel = Math.max(0, fuel - dt * 16);
          if (rich && Math.random() < 0.6) {
            particles.push({
              x: rx + (Math.random() - 0.5) * 8,
              y: ry + 18,
              vx: (Math.random() - 0.5) * 40,
              vy: 120 + Math.random() * 80,
              life: 0.3,
              col: '#f59e0b'
            });
          }
        } else {
          vy += 520 * dt;
          fuel = Math.min(100, fuel + dt * 4);
        }
        vy = Math.max(-360, Math.min(360, vy));
        ry += vy * dt;
        if (ry < 26) { ry = 26; vy = Math.max(0, vy * -0.3); }
        if (ry > H - 30) {
          ry = H - 30;
          vy = Math.min(vy, 0);
          // scraping ground costs fuel not life
          fuel = Math.max(0, fuel - dt * 20);
        }
        if (fuel <= 0 && ry >= H - 31) hit();

        spawnT -= dt;
        if (spawnT <= 0) {
          spawnGate();
          spawnT = Math.max(0.9, 1.6 - dist * 0.0008);
        }

        for (const g of gates) {
          g.y += speed * dt;
          const inX = rx > g.gapX - 10 && rx < g.gapX + g.gapW + 10;
          const nearY = Math.abs(g.y - ry) < 26;
          if (nearY && !inX) {
            g.passed = true;
            hit();
            if (ended) break;
          }
          if (!g.passed && g.y > ry + 10) {
            g.passed = true;
            score += 25;
            audio.beep(660, 0.05, 'triangle', 0.04);
            hooks.onScore(score);
          }
          if (g.star && !g.starGot) {
            const sx = g.gapX + g.gapW / 2;
            if (Math.hypot(rx - sx, ry - g.y) < 28) {
              g.starGot = true;
              score += 60;
              fuel = Math.min(100, fuel + 25);
              burst(sx, g.y, '#fde047', 14);
              audio.beep(980, 0.07, 'triangle', 0.05);
              hooks.onScore(score);
            }
          }
        }
        gates = gates.filter((g) => g.y < H + 80);

        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#020617');
        bg.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        // stars
        ctx.fillStyle = 'rgba(226,232,240,.6)';
        for (let i = 0; i < 50; i++) {
          const sx = (i * 71) % W;
          const sy = ((i * 43 + dist * 0.5) % H);
          ctx.fillRect(sx, sy, 1.5, 1.5);
        }

        for (const g of gates) {
          // canyon walls with gap
          ctx.fillStyle = '#312e81';
          ctx.shadowColor = '#4f46e5';
          ctx.shadowBlur = 8;
          ctx.fillRect(0, g.y - 30, g.gapX, 60);
          ctx.fillRect(g.gapX + g.gapW, g.y - 30, W - g.gapX - g.gapW, 60);
          ctx.shadowBlur = 0;
          // gap edges
          ctx.fillStyle = '#818cf8';
          ctx.fillRect(g.gapX - 6, g.y - 30, 6, 60);
          ctx.fillRect(g.gapX + g.gapW, g.y - 30, 6, 60);
          if (g.star && !g.starGot) {
            const sx = g.gapX + g.gapW / 2;
            ctx.fillStyle = '#fde047';
            ctx.shadowColor = '#facc15';
            ctx.shadowBlur = 14;
            ctx.beginPath();
            for (let i = 0; i < 5; i++) {
              const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
              const r1 = 12, r2 = 5;
              const hx = sx + Math.cos(a) * r1;
              const hy = g.y + Math.sin(a) * r1;
              if (i) ctx.lineTo(hx, hy);
              else ctx.moveTo(hx, hy);
              ctx.lineTo(sx + Math.cos(a + Math.PI / 5) * r2, g.y + Math.sin(a + Math.PI / 5) * r2);
            }
            ctx.closePath();
            ctx.fill();
            ctx.shadowBlur = 0;
          }
        }

        // rocket
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(Math.max(-0.5, Math.min(0.5, vy / 500)));
        if (thrusting && fuel > 0) {
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.moveTo(-6, 16);
          ctx.lineTo(0, 30 + Math.random() * 10);
          ctx.lineTo(6, 16);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -20);
        ctx.quadraticCurveTo(12, 0, 10, 16);
        ctx.lineTo(-10, 16);
        ctx.quadraticCurveTo(-12, 0, 0, -20);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.arc(0, -4, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.moveTo(-10, 10); ctx.lineTo(-16, 18); ctx.lineTo(-10, 16);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(10, 10); ctx.lineTo(16, 18); ctx.lineTo(10, 16);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.35);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        // fuel
        ctx.fillStyle = 'rgba(148,163,184,.3)';
        ctx.fillRect(18, 44, 130, 12);
        ctx.fillStyle = fuel > 25 ? '#22d3ee' : '#f43f5e';
        ctx.fillRect(18, 44, 130 * (fuel / 100), 12);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`${Math.floor(dist)}m`, W / 2, 32);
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
        ctx.fillStyle = '#1e1b4b';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Fuel: ${Math.floor(fuel)} Lives: ${lives}`, 20, 30);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(rx - 10, ry - 16, 20, 32);
        for (const g of gates) {
          ctx.fillStyle = '#312e81';
          ctx.fillRect(0, g.y - 20, g.gapX, 40);
          ctx.fillRect(g.gapX + g.gapW, g.y - 20, W - g.gapX - g.gapW, 40);
        }
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('ROCKET RIDE', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Hold space / center tap to thrust · sides to steer · grab ★ fuel', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Crashed — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${Math.floor(dist)}m · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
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
        canvas.removeEventListener('pointerup', onUp);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (action === 'jump') {
          if (down) {
            if (!started) started = true;
            else if (ended) reset();
            else setThrust(true);
          } else setThrust(false);
          return;
        }
        if (!down || !started || ended) return;
        if (action === 'left') rx = Math.max(24, rx - 30);
        else if (action === 'right') rx = Math.min(W - 24, rx + 30);
      }
    };
  }
};
export default engine;
