import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Orbit Ops — original GameVerse Studio gravity slingshot.
   Drag-and-release probes around planets to collect beacons.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Planet = { x: number; y: number; r: number; mass: number; col: string };
type Beacon = { x: number; y: number; got: boolean };
type Probe = { x: number; y: number; vx: number; vy: number; trail: { x: number; y: number }[] };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let planets: Planet[] = [];
    let beacons: Beacon[] = [];
    let probe: Probe | null = null;
    let dragging = false;
    let dragStart = { x: 0, y: 0 };
    let dragNow = { x: 0, y: 0 };
    let score = 0, best = bestScore.get('orbit-ops');
    let shots = 8, level = 1, got = 0, total = 4;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const build = (lv: number) => {
      planets = [
        { x: W * 0.35, y: H * 0.45, r: 36, mass: 9000, col: '#22d3ee' },
        { x: W * 0.68, y: H * 0.55, r: 28, mass: 6000, col: '#a855f7' }
      ];
      if (lv >= 2) planets.push({ x: W * 0.55, y: H * 0.28, r: 20, mass: 4000, col: '#f59e0b' });
      beacons = [];
      total = 3 + Math.min(3, lv);
      for (let i = 0; i < total; i++) {
        beacons.push({
          x: 80 + Math.random() * (W - 160),
          y: 70 + Math.random() * (H - 140),
          got: false
        });
      }
      shots = 7 + lv;
      got = 0;
      probe = null;
      dragging = false;
    };

    const reset = () => {
      level = 1; score = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0;
      particles = []; floats = [];
      build(1);
      hooks.onScore(0);
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 35;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 150) particles.splice(0, particles.length - 150);
    };

    const launch = (vx: number, vy: number) => {
      if (shots <= 0 || probe) return;
      shots--;
      probe = { x: W / 2, y: H - 60, vx, vy, trail: [] };
      audio.beep(420, 0.08, 'triangle', 0.04, 700);
      hooks.onScore(score);
    };

    const nextLevelOrEnd = () => {
      if (level >= 5) {
        ended = true;
        if (score > best) { best = score; bestScore.submit('orbit-ops', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
      } else {
        level++;
        score += 150;
        build(level);
        hooks.onScore(score);
      }
    };

    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused || probe || shots <= 0) return;
      const rect = canvas.getBoundingClientRect();
      dragStart = {
        x: ((e.clientX - rect.left) * W) / (rect.width || rect.width),
        y: ((e.clientY - rect.top) * H) / (rect.height || rect.height)
      };
      dragNow = { ...dragStart };
      dragging = true;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const rect = canvas.getBoundingClientRect();
      dragNow = {
        x: ((e.clientX - rect.left) * W) / (rect.width || rect.width),
        y: ((e.clientY - rect.top) * H) / (rect.height || rect.height)
      };
    };
    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      const dx = dragStart.x - dragNow.x;
      const dy = dragStart.y - dragNow.y;
      const mag = Math.hypot(dx, dy);
      if (mag < 15) return;
      const power = Math.min(480, mag * 3.2);
      const ang = Math.atan2(dy, dx);
      launch(Math.cos(ang) * power, Math.sin(ang) * power);
    };
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') paused = !paused;
      if (e.key === ' ' && !probe && shots > 0) {
        // keyboard launch: slight random angle upward
        launch((Math.random() - 0.5) * 200, -420);
        e.preventDefault?.();
      }
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointerleave', onUp);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);

        if (probe) {
          // gravity
          for (const p of planets) {
            const dx = p.x - probe.x;
            const dy = p.y - probe.y;
            const d2 = Math.max(400, dx * dx + dy * dy);
            const f = p.mass / d2;
            probe.vx += (dx / Math.sqrt(d2)) * f * 60 * dt;
            probe.vy += (dy / Math.sqrt(d2)) * f * 60 * dt;
            // crash into planet
            if (Math.hypot(dx, dy) < p.r + 6) {
              burst(probe.x, probe.y, '#f43f5e', 18);
              audio.beep(140, 0.12, 'sawtooth', 0.05);
              probe = null;
              break;
            }
          }
          if (probe) {
            probe.x += probe.vx * dt;
            probe.y += probe.vy * dt;
            probe.trail.push({ x: probe.x, y: probe.y });
            if (probe.trail.length > 60) probe.trail.shift();

            // beacon collect
            for (const b of beacons) {
              if (!b.got && Math.hypot(b.x - probe.x, b.y - probe.y) < 22) {
                b.got = true;
                got++;
                score += 100;
                burst(b.x, b.y, '#fde047', 16);
                audio.beep(980, 0.08, 'triangle', 0.05);
                floats.push({ x: b.x, y: b.y, text: '+100', life: 0.7, col: '#fde047' });
                hooks.onScore(score);
              }
            }

            // bounds / timeout → spent shot
            if (probe.x < -60 || probe.x > W + 60 || probe.y < -60 || probe.y > H + 60) {
              probe = null;
            }
          }

          if (!probe && shots <= 0 && got < total) {
            ended = true;
            if (score > best) { best = score; bestScore.submit('orbit-ops', score); }
            hooks.onScore(score);
            hooks.onEnd(score);
          }
          if (got >= total) {
            probe = null;
            nextLevelOrEnd();
          }
        }

        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 32 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#020617');
        bg.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        // stars
        ctx.fillStyle = 'rgba(226,232,240,.7)';
        for (let i = 0; i < 70; i++) {
          const sx = (i * 97) % W;
          const sy = (i * 53) % H;
          ctx.fillRect(sx, sy, 1.5, 1.5);
        }

        // launch pad
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.roundRect?.(W / 2 - 30, H - 50, 60, 30, 6);
        ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('PAD', W / 2, H - 34);

        for (const p of planets) {
          const glow = ctx.createRadialGradient(p.x, p.y, p.r * 0.2, p.x, p.y, p.r * 1.4);
          glow.addColorStop(0, p.col);
          glow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = glow;
          ctx.globalAlpha = 0.35;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 1.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.fillStyle = p.col;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(15,23,42,.35)';
          ctx.beginPath();
          ctx.arc(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }

        for (const b of beacons) {
          if (b.got) continue;
          ctx.fillStyle = '#fde047';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.moveTo(b.x, b.y - 12);
          ctx.lineTo(b.x + 9, b.y);
          ctx.lineTo(b.x, b.y + 12);
          ctx.lineTo(b.x - 9, b.y);
          ctx.closePath();
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        if (probe) {
          // trail
          for (let i = 1; i < probe.trail.length; i++) {
            ctx.globalAlpha = i / probe.trail.length * 0.7;
            ctx.strokeStyle = '#67e8f9';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(probe.trail[i - 1].x, probe.trail[i - 1].y);
            ctx.lineTo(probe.trail[i].x, probe.trail[i].y);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#e2e8f0';
          ctx.shadowColor = '#67e8f9';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(probe.x, probe.y, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        } else if (dragging) {
          // aim vector
          ctx.strokeStyle = 'rgba(103,232,249,.8)';
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(W / 2, H - 60);
          ctx.lineTo(dragNow.x, dragNow.y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(226,232,240,.8)';
          ctx.beginPath();
          ctx.arc(W / 2, H - 60, 8, 0, Math.PI * 2);
          ctx.fill();
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.7);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 17px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(f.text, f.x, f.y);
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
        ctx.fillText(`LEVEL ${level}/5 · ${got}/${total} BEACONS`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = shots <= 2 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText(`SHOTS ${shots}`, W - 18, 32);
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
        ctx.fillText(`Score: ${score} Shots: ${shots} Beacons: ${got}/${total}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('ORBIT OPS', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Drag from pad to aim · release to slingshot · collect ★ beacons · avoid planets', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.75)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Mission End — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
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
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerup', onUp);
        canvas.removeEventListener('pointerleave', onUp);
        window.removeEventListener('keydown', key);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (!started) { if (action === 'jump') started = true; return; }
        if (ended) { if (action === 'jump') reset(); return; }
        if (action === 'jump' && !probe && shots > 0) launch((Math.random() - 0.5) * 200, -420);
      }
    };
  }
};
export default engine;
