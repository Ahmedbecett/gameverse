import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Star Lanes — original GameVerse Studio lane dodger.
   Change lanes to dodge debris, collect star fuel, endless high-speed run.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Obstacle = { lane: number; y: number; kind: 'rock' | 'gate'; w: number };
type Star = { lane: number; y: number; got: boolean };

const LANES = 4;

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let lane = 1, targetLane = 1, lerpX = 0;
    let obstacles: Obstacle[] = [];
    let stars: Star[] = [];
    let score = 0, best = bestScore.get('star-lanes');
    let fuel = 3, combo = 0, comboT = 0, speed = 280, dist = 0;
    let spawnT = 0.7, starT = 1.2;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, invT = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const laneX = (l: number) => (W / (LANES + 1)) * (l + 1);

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 30;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35, col });
      }
      if (particles.length > 140) particles.splice(0, particles.length - 140);
    };

    const reset = () => {
      lane = 1; targetLane = 1; lerpX = laneX(1);
      obstacles = []; stars = [];
      score = 0; fuel = 3; combo = 0; comboT = 0;
      speed = 280; dist = 0;
      spawnT = 0.8; starT = 1.4;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; invT = 0;
      particles = [];
      hooks.onScore(0);
    };

    const die = () => {
      ended = true;
      shake = 14;
      audio.chord([320, 240, 150], 0.22, 'sawtooth', 0.05);
      burst(lerpX, H - 100, '#f43f5e', 26);
      if (score > best) { best = score; bestScore.submit('star-lanes', score); }
      hooks.onEnd(score);
    };

    const move = (d: number) => {
      if (!started || paused || ended) return;
      const nl = Math.max(0, Math.min(LANES - 1, targetLane + d));
      if (nl !== targetLane) {
        targetLane = nl;
        audio.beep(400 + nl * 40, 0.04, 'triangle', 0.03);
      }
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === 'ArrowLeft' || e.key === 'a') move(-1);
      if (e.key === 'ArrowRight' || e.key === 'd') move(1);
    };
    const pointer = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || W);
      const l = Math.max(0, Math.min(LANES - 1, Math.floor(px / (W / LANES))));
      if (l < targetLane) move(-1);
      else if (l > targetLane) move(1);
    };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', pointer);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (invT > 0) invT -= dt;
        if (comboT > 0) { comboT -= dt; if (comboT <= 0) combo = 0; }
        speed = Math.min(560, 280 + elapsed * 8);
        dist += speed * dt;

        lerpX += (laneX(targetLane) - lerpX) * Math.min(1, dt * 14);
        lane = targetLane;

        spawnT -= dt;
        if (spawnT <= 0) {
          const l = (Math.random() * LANES) | 0;
          const kind: Obstacle['kind'] = Math.random() < 0.25 ? 'gate' : 'rock';
          obstacles.push({ lane: l, y: -40, kind, w: kind === 'gate' ? 70 : 44 });
          // sometimes double
          if (elapsed > 15 && Math.random() < 0.35) {
            const l2 = (l + 1 + ((Math.random() * (LANES - 1)) | 0)) % LANES;
            obstacles.push({ lane: l2, y: -40, kind: 'rock', w: 44 });
          }
          spawnT = Math.max(0.45, 1.1 - elapsed * 0.01);
        }
        starT -= dt;
        if (starT <= 0) {
          stars.push({ lane: (Math.random() * LANES) | 0, y: -30, got: false });
          starT = 1.2 + Math.random() * 1.4;
        }

        const py = H - 90;
        for (const o of obstacles) o.y += speed * dt;
        for (const s of stars) s.y += speed * dt;
        obstacles = obstacles.filter((o) => o.y < H + 50);
        stars = stars.filter((s) => s.y < H + 40);

        if (invT <= 0) {
          for (const o of obstacles) {
            if (o.lane !== lane) continue;
            const ox = laneX(o.lane);
            if (Math.abs(o.y - py) < 30 && Math.abs(ox - lerpX) < 40) {
              fuel--;
              invT = 1.2;
              combo = 0;
              shake = 10;
              o.y = H + 999;
              burst(lerpX, py, '#f43f5e', 18);
              audio.beep(160, 0.14, 'sawtooth', 0.05, 80);
              hooks.onScore(score);
              if (fuel <= 0) die();
              break;
            }
          }
        }

        for (const s of stars) {
          if (s.got) continue;
          if (s.lane === lane && Math.abs(s.y - py) < 28) {
            s.got = true;
            combo++;
            comboT = 2.5;
            const pts = 15 + Math.min(45, combo * 5);
            score += pts;
            audio.beep(720 + Math.min(combo, 12) * 30, 0.05, 'sine', 0.04);
            burst(laneX(s.lane), s.y, '#fde047', 10);
            hooks.onScore(score);
          }
        }

        score += Math.floor(speed * dt * 0.04);
        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#03060f');
        bg.addColorStop(1, '#0c1228');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // star streaks
        ctx.strokeStyle = 'rgba(226,232,240,.25)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 20; i++) {
          const sx = (i * 67 + (dist * 0.3) % 67) % W;
          const sy = (i * 41 + dist * 1.5) % H;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx, sy + 18);
          ctx.stroke();
        }

        // lanes
        for (let l = 0; l < LANES; l++) {
          const x = laneX(l);
          ctx.fillStyle = l === lane ? 'rgba(34,211,238,.08)' : 'rgba(148,163,184,.04)';
          ctx.fillRect(x - 50, 40, 100, H - 50);
          ctx.strokeStyle = 'rgba(148,163,184,.2)';
          ctx.beginPath();
          ctx.moveTo(x - 50, 40);
          ctx.lineTo(x - 50, H - 10);
          ctx.stroke();
        }

        for (const o of obstacles) {
          const x = laneX(o.lane);
          if (o.kind === 'rock') {
            ctx.fillStyle = '#94a3b8';
            ctx.shadowColor = '#64748b';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
              const a = (i / 6) * Math.PI * 2 + elapsed;
              const r = 20 + Math.sin(i * 3) * 5;
              const hx = x + Math.cos(a) * r;
              const hy = o.y + Math.sin(a) * r;
              if (i) ctx.lineTo(hx, hy);
              else ctx.moveTo(hx, hy);
            }
            ctx.closePath();
            ctx.fill();
            ctx.shadowBlur = 0;
          } else {
            ctx.strokeStyle = '#f43f5e';
            ctx.lineWidth = 6;
            ctx.shadowColor = '#f43f5e';
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.moveTo(x - 40, o.y - 24);
            ctx.lineTo(x - 40, o.y + 24);
            ctx.moveTo(x + 40, o.y - 24);
            ctx.lineTo(x + 40, o.y + 24);
            ctx.stroke();
            ctx.shadowBlur = 0;
          }
        }

        for (const s of stars) {
          if (s.got) continue;
          const x = laneX(s.lane);
          ctx.fillStyle = '#fde047';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          for (let i = 0; i < 5; i++) {
            const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
            const r1 = 12, r2 = 5;
            const hx = x + Math.cos(a) * r1;
            const hy = s.y + Math.sin(a) * r1;
            if (i) ctx.lineTo(hx, hy);
            else ctx.moveTo(hx, hy);
            const a2 = a + Math.PI / 5;
            ctx.lineTo(x + Math.cos(a2) * r2, s.y + Math.sin(a2) * r2);
          }
          ctx.closePath();
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        // ship
        if (invT <= 0 || Math.floor(elapsed * 12) % 2 === 0) {
          ctx.save();
          ctx.translate(lerpX, H - 90);
          ctx.fillStyle = '#22d3ee';
          ctx.shadowColor = '#22d3ee';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.moveTo(0, -18);
          ctx.lineTo(-14, 14);
          ctx.lineTo(0, 6);
          ctx.lineTo(14, 14);
          ctx.closePath();
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#fde047';
          ctx.fillRect(-4, 8, 8, 10 + Math.random() * 6);
          ctx.restore();
        }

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
        ctx.fillText(`SCORE ${score}`, 18, 30);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText(`BEST ${best}`, W / 2, 28);
        ctx.textAlign = 'right';
        ctx.fillStyle = fuel <= 1 ? '#f43f5e' : '#22d3ee';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText('◆'.repeat(Math.max(0, fuel)), W - 18, 30);
        if (combo > 1) {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#fde047';
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.fillText(`x${combo}`, 150, 30);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#0c1228';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Fuel: ${fuel}`, 20, 30);
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath(); ctx.arc(lerpX, H - 90, 14, 0, Math.PI * 2); ctx.fill();
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('STAR LANES', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('← → / A D / tap lane to dodge · collect stars · 3 fuel', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Wrecked — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Space / Restart to fly again' : 'Press P or Pause to resume', W / 2, H / 2 + 26);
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
        if (action === 'jump') { if (!started) started = true; }
        if (action === 'left') move(-1);
        if (action === 'right') move(1);
      }
    };
  }
};
export default engine;
