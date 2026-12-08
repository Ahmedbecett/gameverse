import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Sky Stack Deluxe — original GameVerse Studio sky-island hopper.
   Auto-bounce across floating platforms; collect gems, avoid the void.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Platform = { x: number; y: number; w: number; kind: 'normal' | 'crumble' | 'spring' };
type Gem = { x: number; y: number; got: boolean };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let px = W / 2, py = H - 100, vx = 0, vy = 0;
    let platforms: Platform[] = [];
    let gems: Gem[] = [];
    let score = 0, best = bestScore.get('sky-stack-deluxe');
    let height = 0, camY = 0, combo = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, dir = 1;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const reset = () => {
      px = W / 2; py = H - 100; vx = 0; vy = -420;
      platforms = [{ x: W / 2 - 70, y: H - 60, w: 140, kind: 'normal' }];
      gems = [];
      score = 0; height = 0; camY = 0; combo = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; dir = 1;
      particles = [];
      hooks.onScore(0);
      for (let i = 0; i < 6; i++) spawnPlat(-i * 95);
    };

    const spawnPlat = (offsetY: number) => {
      const w = 70 + Math.random() * 60;
      const x = 30 + Math.random() * (W - 60 - w);
      const roll = Math.random();
      const kind: Platform['kind'] = roll < 0.18 ? 'spring' : roll < 0.42 ? 'crumble' : 'normal';
      platforms.push({ x, y: py - 130 + offsetY, w, kind });
      if (Math.random() < 0.45) {
        gems.push({ x: x + w / 2, y: py - 160 + offsetY, got: false });
      }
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
      ended = true;
      shake = 12;
      audio.chord([320, 240, 150], 0.2, 'sawtooth', 0.05);
      if (score > best) { best = score; bestScore.submit('sky-stack-deluxe', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === 'ArrowLeft' || e.key === 'a') { dir = -1; vx = -220; }
      if (e.key === 'ArrowRight' || e.key === 'd') { dir = 1; vx = 220; }
      if (e.key === ' ') { vy = Math.min(vy, -260); e.preventDefault?.(); }
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      const rect = canvas.getBoundingClientRect();
      const rel = (e.clientX - rect.left) / (rect.width || rect.width);
      if (rel < 0.4) { dir = -1; vx = -220; }
      else if (rel > 0.6) { dir = 1; vx = 220; }
      else vy = Math.min(vy, -260);
    };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', onDown);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        vy += 980 * dt;
        px += vx * dt;
        py += vy * dt;
        vx *= 0.96;
        if (px < 16) { px = 16; vx = Math.abs(vx) * 0.5; }
        if (px > W - 16) { px = W - 16; vx = -Math.abs(vx) * 0.5; }

        // land
        if (vy > 0) {
          for (const p of platforms) {
            if (px > p.x - 8 && px < p.x + p.w + 8 && py + 16 > p.y && py + 16 < p.y + 18) {
              py = p.y - 16;
              if (p.kind === 'spring') {
                vy = -640;
                audio.beep(780, 0.08, 'triangle', 0.05, 1100);
                burst(px, p.y, '#34d399', 12);
              } else if (p.kind === 'crumble') {
                vy = -440;
                p.w = 0; // falls away
                audio.beep(300, 0.06, 'square', 0.04);
              } else {
                vy = -470;
                audio.beep(520, 0.06, 'triangle', 0.04);
              }
              combo++;
              score += 10 + Math.min(40, combo * 3);
              hooks.onScore(score);
              break;
            }
          }
        }

        // height / camera
        const climbed = Math.max(0, (H - 100) - py);
        if (climbed > height) {
          height = climbed;
          camY = py - H * 0.4;
          hooks.onScore(score);
        }

        // spawn above
        const topY = Math.min(...platforms.map((p) => p.y));
        if (topY > camY - 160) spawnPlat(0);
        // fix: ensure a platform exists roughly 130px above current top
        if (platforms.length && topY > py - 200) {
          const np = platforms[platforms.length - 1];
          if (np.y >= py - 60) {
            np.y = py - 130 - Math.random() * 40;
            np.x = 30 + Math.random() * (W - 140);
          }
        }

        // gems
        for (const g of gems) {
          if (g.got) continue;
          if (Math.hypot(g.x - px, g.y - py) < 26) {
            g.got = true;
            score += 30;
            audio.beep(920, 0.06, 'sine', 0.045);
            burst(g.x, g.y, '#fde047', 10);
            hooks.onScore(score);
          }
        }

        // cull
        platforms = platforms.filter((p) => p.y < camY + H + 80 && p.w > 0);
        gems = gems.filter((g) => g.y < camY + H + 80 && !g.got);

        if (py > camY + H + 50) die();

        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 200 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0b1d3a');
        bg.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        // clouds
        ctx.fillStyle = 'rgba(226,232,240,.12)';
        for (let i = 0; i < 5; i++) {
          const cx = ((i * 173 + elapsed * 12) % (W + 120)) - 60;
          const cy = 60 + ((i * 89) % (H - 120)) - camY * 0.2;
          ctx.beginPath();
          ctx.ellipse(cx, cy, 50, 18, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        for (const p of platforms) {
          const py2 = p.y - camY;
          if (py2 < -30 || py2 > H + 30) continue;
          const col = p.kind === 'spring' ? '#34d399' : p.kind === 'crumble' ? '#f59e0b' : '#22d3ee';
          ctx.fillStyle = col;
          ctx.shadowColor = col;
          ctx.shadowBlur = 10;
          ctx.fillRect(p.x, py2, p.w, 12);
          ctx.shadowBlur = 0;
          ctx.fillStyle = 'rgba(15,23,42,.5)';
          ctx.fillRect(p.x, py2 + 9, p.w, 5);
          if (p.kind === 'spring') {
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(p.x + p.w / 2 - 6, py2);
            ctx.lineTo(p.x + p.w / 2, py2 - 8);
            ctx.lineTo(p.x + p.w / 2 + 6, py2);
            ctx.stroke();
          }
        }

        for (const g of gems) {
          const gy = g.y - camY;
          ctx.fillStyle = '#fde047';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.moveTo(g.x, gy - 10);
          ctx.lineTo(g.x + 8, gy);
          ctx.lineTo(g.x, gy + 10);
          ctx.lineTo(g.x - 8, gy);
          ctx.closePath();
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        // player
        const psy = py - camY;
        ctx.fillStyle = '#a855f7';
        ctx.shadowColor = '#a855f7';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(px, psy, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(px + dir * 5, psy - 3, 4, 0, Math.PI * 2);
        ctx.fill();

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.35);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y - camY, 3, 0, Math.PI * 2); ctx.fill();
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
        ctx.fillText(`${Math.floor(height / 10)}m`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText(`BEST ${best}`, W - 18, 32);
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
        ctx.fillText(`Score: ${score} Height: ${Math.floor(height / 10)}`, 20, 30);
        ctx.fillStyle = '#22d3ee';
        for (const p of platforms) ctx.fillRect(p.x, p.y - camY, p.w, 12);
        ctx.fillStyle = '#a855f7';
        ctx.beginPath(); ctx.arc(px, py - camY, 14, 0, Math.PI * 2); ctx.fill();
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('SKY STACK DELUXE', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('A/D or tap sides to steer · auto-bounce · grab gems · springs boost', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Fell — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${Math.floor(height / 10)}m · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', key);
        canvas.removeEventListener('pointerdown', onDown);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (!started) { if (action === 'jump') started = true; return; }
        if (ended) { if (action === 'jump') reset(); return; }
        if (action === 'left') { dir = -1; vx = -220; }
        else if (action === 'right') { dir = 1; vx = 220; }
        else if (action === 'jump') vy = Math.min(vy, -260);
      }
    };
  }
};
export default engine;
