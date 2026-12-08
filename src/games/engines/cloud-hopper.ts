import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Cloud Hopper — original GameVerse Studio one-button sky hopper.
   Bounce between drifting clouds; storms drain you, sunbeams heal.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Cloud = { x: number; y: number; w: number; kind: 'normal' | 'storm' | 'sun' };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let px = W / 2, py = H - 80, vx = 0, vy = 0;
    let clouds: Cloud[] = [];
    let score = 0, best = bestScore.get('cloud-hopper');
    let height = 0, camY = 0, combo = 0;
    let hearts = 3;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, dir = 1;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const reset = () => {
      px = W / 2; py = H - 80; vx = 0; vy = -420;
      clouds = [{ x: W / 2 - 80, y: H - 50, w: 160, kind: 'normal' }];
      score = 0; height = 0; camY = 0; combo = 0; hearts = 3;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; dir = 1;
      particles = [];
      hooks.onScore(0);
      for (let i = 0; i < 7; i++) spawnCloud(-i * 90);
    };

    const spawnCloud = (offsetY: number) => {
      const w = 80 + Math.random() * 70;
      const x = 20 + Math.random() * (W - 40 - w);
      const roll = Math.random();
      const kind: Cloud['kind'] = roll < 0.18 ? 'storm' : roll < 0.38 ? 'sun' : 'normal';
      clouds.push({ x, y: py - 120 + offsetY, w, kind });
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
      if (score > best) { best = score; bestScore.submit('cloud-hopper', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === 'ArrowLeft' || e.key === 'a') { dir = -1; vx = -200; }
      if (e.key === 'ArrowRight' || e.key === 'd') { dir = 1; vx = 200; }
      if (e.key === ' ') { vy = Math.min(vy, -240); e.preventDefault?.(); }
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      const rect = canvas.getBoundingClientRect();
      const rel = (e.clientX - rect.left) / (rect.width || rect.width);
      if (rel < 0.35) { dir = -1; vx = -200; }
      else if (rel > 0.65) { dir = 1; vx = 200; }
      else vy = Math.min(vy, -240);
    };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', onDown);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        vy += 920 * dt;
        px += vx * dt;
        py += vy * dt;
        vx *= 0.96;
        if (px < 16) { px = 16; vx = Math.abs(vx) * 0.5; }
        if (px > W - 16) { px = W - 16; vx = -Math.abs(vx) * 0.5; }

        if (vy > 0) {
          for (const c of clouds) {
            if (px > c.x - 8 && px < c.x + c.w + 8 && py + 14 > c.y && py + 14 < c.y + 20) {
              py = c.y - 14;
              if (c.kind === 'storm') {
                hearts--;
                shake = 12;
                burst(px, c.y, '#a855f7', 16);
                audio.beep(200, 0.12, 'sawtooth', 0.05);
                c.kind = 'normal';
                if (hearts <= 0) { die(); return; }
              } else if (c.kind === 'sun') {
                hearts = Math.min(3, hearts + 1);
                score += 40;
                burst(px, c.y, '#fde047', 14);
                audio.beep(880, 0.08, 'triangle', 0.05);
                c.kind = 'normal';
              } else {
                combo++;
                score += 10 + Math.min(40, combo * 3);
                audio.beep(520, 0.06, 'triangle', 0.04);
              }
              vy = -460;
              hooks.onScore(score);
              break;
            }
          }
        }

        const climbed = Math.max(0, (H - 80) - py);
        if (climbed > height) {
          height = climbed;
          camY = py - H * 0.4;
          hooks.onScore(score);
        }

        const topY = Math.min(...clouds.map((c) => c.y));
        if (topY > camY - 160) spawnCloud(0);
        if (clouds.length && topY > py - 200) {
          const last = clouds[clouds.length - 1];
          if (last.y >= py - 60) {
            last.y = py - 120 - Math.random() * 40;
            last.x = 20 + Math.random() * (W - 140);
          }
        }

        clouds = clouds.filter((c) => c.y < camY + H + 80);
        if (py > camY + H + 50) die();

        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 200 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#38bdf8');
        bg.addColorStop(1, '#e0f2fe');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        // sun
        ctx.fillStyle = '#fde68a';
        ctx.shadowColor = '#fbbf24';
        ctx.shadowBlur = 40;
        ctx.beginPath();
        ctx.arc(W - 90, 70, 40, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        for (const c of clouds) {
          const cy = c.y - camY;
          if (cy < -40 || cy > H + 40) continue;
          if (c.kind === 'storm') {
            ctx.fillStyle = '#64748b';
            ctx.shadowColor = '#a855f7';
            ctx.shadowBlur = 10;
          } else if (c.kind === 'sun') {
            ctx.fillStyle = '#fde68a';
            ctx.shadowColor = '#facc15';
            ctx.shadowBlur = 14;
          } else {
            ctx.fillStyle = '#f8fafc';
            ctx.shadowColor = '#fff';
            ctx.shadowBlur = 6;
          }
          ctx.beginPath();
          ctx.ellipse(c.x + c.w / 2, cy, c.w / 2, 18, 0, 0, Math.PI * 2);
          ctx.ellipse(c.x + c.w * 0.3, cy - 8, c.w * 0.25, 14, 0, 0, Math.PI * 2);
          ctx.ellipse(c.x + c.w * 0.7, cy - 6, c.w * 0.22, 12, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          if (c.kind === 'storm') {
            ctx.fillStyle = '#fde047';
            ctx.font = 'bold 14px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⚡', c.x + c.w / 2, cy + 2);
          } else if (c.kind === 'sun') {
            ctx.fillStyle = '#b45309';
            ctx.font = 'bold 14px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('☀', c.x + c.w / 2, cy + 2);
          }
        }

        // player
        const psy = py - camY;
        ctx.fillStyle = '#f43f5e';
        ctx.shadowColor = '#fb7185';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.ellipse(px, psy, 14, 12, 0, 0, Math.PI * 2);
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

        ctx.fillStyle = '#0f172a';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#334155';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`${Math.floor(height / 10)}m · ×${combo}`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = hearts <= 1 ? '#f43f5e' : '#0f172a';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText('♥'.repeat(Math.max(0, hearts)), W - 18, 32);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(15,23,42,.45)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Hearts: ${hearts} Height: ${Math.floor(height / 10)}`, 20, 30);
        ctx.fillStyle = '#f8fafc';
        for (const c of clouds) ctx.fillRect(c.x, c.y - camY, c.w, 14);
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath(); ctx.arc(px, py - camY, 12, 0, Math.PI * 2); ctx.fill();
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('CLOUD HOPPER', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('A/D or tap sides to steer · auto-bounce · ☀ heals · ⚡ hurts', W / 2, H / 2 + 26);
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
        if (action === 'left') { dir = -1; vx = -200; }
        else if (action === 'right') { dir = 1; vx = 200; }
        else if (action === 'jump') vy = Math.min(vy, -240);
      }
    };
  }
};
export default engine;
