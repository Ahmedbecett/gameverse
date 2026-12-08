import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Robo Rescue — original GameVerse Studio top-down escort arcade.
   Collect stranded bots and ferry them to the portal before time runs out.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Bot = { x: number; y: number; rescued: boolean };
type Spark = { x: number; y: number; vx: number; vy: number; life: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let rx = W / 2, ry = H / 2;
    let bots: Bot[] = [];
    let sparks: Spark[] = [];
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let carrying: Bot | null = null;
    let score = 0, best = bestScore.get('robo-rescue');
    let rescued = 0, total = 6, timeLeft = 60, wave = 1;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, portalPulse = 0;
    const keys = new Set<string>();

    const portal = { x: W - 70, y: H / 2, r: 30 };

    const spawnBots = () => {
      bots = [];
      for (let i = 0; i < total; i++) {
        bots.push({
          x: 60 + Math.random() * (W - 200),
          y: 60 + Math.random() * (H - 120),
          rescued: false
        });
      }
    };

    const reset = () => {
      rx = 90; ry = H / 2;
      carrying = null;
      score = 0; rescued = 0; total = 6; timeLeft = 60; wave = 1;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; portalPulse = 0;
      particles = []; sparks = [];
      keys.clear();
      spawnBots();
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

    const spawnSparks = () => {
      sparks.push({
        x: Math.random() < 0.5 ? -10 : W + 10,
        y: 40 + Math.random() * (H - 80),
        vx: (Math.random() < 0.5 ? 1 : -1) * (80 + Math.random() * 80 + wave * 10),
        vy: (Math.random() - 0.5) * 60,
        life: 6
      });
    };

    const finish = () => {
      ended = true;
      audio.chord([523, 659, 784], 0.16, 'triangle', 0.05);
      if (score > best) { best = score; bestScore.submit('robo-rescue', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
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
        if (k === ' ' || k === 'f') { /* pick/drop handled continuously */ e.preventDefault?.(); }
      } else keys.delete(k);
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      // move toward pointer
      const rect = canvas.getBoundingClientRect();
      rx = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      ry = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
    };
    const onMove = (e: PointerEvent) => {
      if (ended || paused || !started || e.buttons === 0) return;
      const rect = canvas.getBoundingClientRect();
      rx = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      ry = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        timeLeft -= dt;
        portalPulse += dt;
        if (timeLeft <= 0) {
          timeLeft = 0;
          finish();
          return;
        }

        const speed = 260;
        if (keys.has('ArrowLeft') || keys.has('a')) rx -= speed * dt;
        if (keys.has('ArrowRight') || keys.has('d')) rx += speed * dt;
        if (keys.has('ArrowUp') || keys.has('w')) ry -= speed * dt;
        if (keys.has('ArrowDown') || keys.has('s')) ry += speed * dt;
        rx = Math.max(24, Math.min(W - 24, rx));
        ry = Math.max(24, Math.min(H - 24, ry));

        // pick up
        if (!carrying) {
          for (const b of bots) {
            if (!b.rescued && Math.hypot(b.x - rx, b.y - ry) < 34) {
              carrying = b;
              audio.beep(700, 0.06, 'triangle', 0.04);
              break;
            }
          }
        } else {
          carrying.x = rx;
          carrying.y = ry - 28;
          // drop into portal
          if (Math.hypot(portal.x - rx, portal.y - ry) < portal.r + 16) {
            carrying.rescued = true;
            rescued++;
            score += 100 + Math.floor(timeLeft);
            burst(portal.x, portal.y, '#34d399', 18);
            audio.chord([659, 784, 988], 0.1, 'triangle', 0.05);
            hooks.onScore(score);
            carrying = null;
            if (rescued >= total) {
              score += Math.floor(timeLeft * 5);
              if (wave >= 3) {
                finish();
                return;
              }
              wave++;
              total = 5 + wave;
              timeLeft = Math.min(90, timeLeft + 25);
              spawnBots();
              hooks.onScore(score);
            }
          }
        }

        // sparks (hazards)
        if (Math.random() < dt * (0.6 + wave * 0.25)) spawnSparks();
        for (const s of sparks) {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.life -= dt;
          if (Math.hypot(s.x - rx, s.y - ry) < 22) {
            s.life = 0;
            shake = 12;
            score = Math.max(0, score - 40);
            timeLeft = Math.max(0, timeLeft - 2);
            burst(rx, ry, '#f43f5e', 14);
            audio.beep(180, 0.1, 'square', 0.045);
            hooks.onScore(score);
          }
        }
        sparks = sparks.filter((s) => s.life > 0 && s.x > -40 && s.x < W + 40);

        score += Math.floor(dt * 2);
        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0f172a');
        bg.addColorStop(1, '#1e293b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        // grid floor
        ctx.strokeStyle = 'rgba(56,189,248,.12)';
        ctx.lineWidth = 1;
        for (let x = 0; x < W; x += 40) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
        }
        for (let y = 0; y < H; y += 40) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
        }

        // portal
        const pr = portal.r + Math.sin(portalPulse * 4) * 4;
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 4;
        ctx.shadowColor = '#34d399';
        ctx.shadowBlur = 20;
        ctx.beginPath();
        ctx.arc(portal.x, portal.y, pr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(52,211,153,.2)';
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#34d399';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('PORTAL', portal.x, portal.y);

        // bots
        for (const b of bots) {
          if (b.rescued) continue;
          if (carrying === b) continue;
          ctx.fillStyle = '#a855f7';
          ctx.shadowColor = '#c084fc';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.roundRect?.(b.x - 12, b.y - 14, 24, 26, 6);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#fff';
          ctx.fillRect(b.x - 6, b.y - 6, 4, 4);
          ctx.fillRect(b.x + 2, b.y - 6, 4, 4);
        }

        // sparks
        for (const s of sparks) {
          ctx.fillStyle = '#f59e0b';
          ctx.shadowColor = '#fbbf24';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(s.x, s.y, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        // player
        ctx.fillStyle = '#22d3ee';
        ctx.shadowColor = '#67e8f9';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(rx, ry, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('R', rx, ry);

        if (carrying) {
          ctx.fillStyle = '#c084fc';
          ctx.beginPath();
          ctx.roundRect?.(rx - 10, ry - 42, 20, 22, 5);
          ctx.fill();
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
        ctx.fillText(`WAVE ${wave} · ${rescued}/${total} SAFE`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = timeLeft < 10 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText(`${Math.ceil(timeLeft)}s`, W - 18, 32);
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
        ctx.fillText(`Score: ${score} Rescued: ${rescued}/${total} Time: ${Math.ceil(timeLeft)}`, 20, 30);
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath(); ctx.arc(rx, ry, 16, 0, Math.PI * 2); ctx.fill();
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('ROBO RESCUE', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('WASD / mouse to move · touch bots to carry · drop them in the green portal', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Shift Over — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${rescued} safe · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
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
        if (action === 'left') rx = Math.max(24, rx - 36);
        else if (action === 'right') rx = Math.min(W - 24, rx + 36);
        else if (action === 'jump') ry = Math.max(24, ry - 36);
      }
    };
  }
};
export default engine;
