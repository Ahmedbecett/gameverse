import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Lava Leap — original GameVerse Studio rising-magma platformer.
   Hop platforms as the lava climbs; collect crystals, never look down.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Plat = { x: number; y: number; w: number; kind: 'normal' | 'crumble' | 'boost' };
type Gem = { x: number; y: number; got: boolean };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let px = W / 2, py = H - 100, vx = 0, vy = 0;
    let plats: Plat[] = [];
    let gems: Gem[] = [];
    let score = 0, best = bestScore.get('lava-leap');
    let height = 0, camY = 0, combo = 0;
    let lavaY = H + 40;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, dir = 1;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const reset = () => {
      px = W / 2; py = H - 100; vx = 0; vy = -450;
      plats = [{ x: W / 2 - 80, y: H - 60, w: 160, kind: 'normal' }];
      gems = [];
      score = 0; height = 0; camY = 0; combo = 0;
      lavaY = H + 40;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; dir = 1;
      particles = [];
      hooks.onScore(0);
      for (let i = 0; i < 7; i++) spawnPlat(-i * 100);
    };

    const spawnPlat = (offsetY: number) => {
      const w = 70 + Math.random() * 70;
      const x = 24 + Math.random() * (W - 48 - w);
      const roll = Math.random();
      const kind: Plat['kind'] = roll < 0.16 ? 'boost' : roll < 0.38 ? 'crumble' : 'normal';
      plats.push({ x, y: py - 125 + offsetY, w, kind });
      if (Math.random() < 0.4) {
        gems.push({ x: x + w / 2, y: py - 155 + offsetY, got: false });
      }
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 35;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35, col });
      }
      if (particles.length > 140) particles.splice(0, particles.length - 140);
    };

    const die = () => {
      ended = true;
      shake = 14;
      audio.chord([320, 240, 150], 0.2, 'sawtooth', 0.05);
      if (score > best) { best = score; bestScore.submit('lava-leap', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === 'ArrowLeft' || e.key === 'a') { dir = -1; vx = -230; }
      if (e.key === 'ArrowRight' || e.key === 'd') { dir = 1; vx = 230; }
      if (e.key === ' ') { vy = Math.min(vy, -280); e.preventDefault?.(); }
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      const rect = canvas.getBoundingClientRect();
      const rel = (e.clientX - rect.left) / (rect.width || rect.width);
      if (rel < 0.35) { dir = -1; vx = -230; }
      else if (rel > 0.65) { dir = 1; vx = 230; }
      else vy = Math.min(vy, -280);
    };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', onDown);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        vy += 1100 * dt;
        px += vx * dt;
        py += vy * dt;
        vx *= 0.96;
        if (px < 16) { px = 16; vx = Math.abs(vx) * 0.5; }
        if (px > W - 16) { px = W - 16; vx = -Math.abs(vx) * 0.5; }

        if (vy > 0) {
          for (const p of plats) {
            if (px > p.x - 8 && px < p.x + p.w + 8 && py + 16 > p.y && py + 16 < p.y + 18) {
              py = p.y - 16;
              if (p.kind === 'boost') {
                vy = -680;
                audio.beep(780, 0.08, 'triangle', 0.05, 1100);
                burst(px, p.y, '#34d399', 12);
              } else if (p.kind === 'crumble') {
                vy = -480;
                p.w = 0;
                audio.beep(300, 0.06, 'square', 0.04);
              } else {
                vy = -500;
                audio.beep(520, 0.06, 'triangle', 0.04);
              }
              combo++;
              score += 10 + Math.min(40, combo * 3);
              hooks.onScore(score);
              break;
            }
          }
        }

        const climbed = Math.max(0, (H - 100) - py);
        if (climbed > height) {
          height = climbed;
          camY = py - H * 0.4;
          score += Math.floor((climbed - height) * 0);
          hooks.onScore(score);
        }

        const topY = Math.min(...plats.map((p) => p.y));
        if (topY > camY - 160) spawnPlat(0);
        if (plats.length && topY > py - 200) {
          const last = plats[plats.length - 1];
          if (last.y >= py - 60) {
            last.y = py - 125 - Math.random() * 40;
            last.x = 24 + Math.random() * (W - 140);
          }
        }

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

        plats = plats.filter((p) => p.y < camY + H + 80 && p.w > 0);
        gems = gems.filter((g) => g.y < camY + H + 80 && !g.got);

        // lava rises toward camera
        lavaY += (camY - 40 - lavaY) * Math.min(1, dt * 0.35);
        lavaY -= 8 * dt; // keep pressure

        if (py > lavaY + 10) die();
        if (py > camY + H + 50) die();

        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#1c0a0a');
        bg.addColorStop(1, '#450a0a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // embers
        ctx.fillStyle = 'rgba(251,146,60,.5)';
        for (let i = 0; i < 30; i++) {
          const ex = (i * 67 + Math.sin(elapsed + i) * 20) % W;
          const ey = H - ((i * 41 + elapsed * 50) % H);
          ctx.beginPath();
          ctx.arc(ex, ey, 2 + (i % 3), 0, Math.PI * 2);
          ctx.fill();
        }

        for (const p of plats) {
          const py2 = p.y - camY;
          if (py2 < -30 || py2 > H + 30) continue;
          const col = p.kind === 'boost' ? '#34d399' : p.kind === 'crumble' ? '#f59e0b' : '#a855f7';
          ctx.fillStyle = col;
          ctx.shadowColor = col;
          ctx.shadowBlur = 10;
          ctx.fillRect(p.x, py2, p.w, 12);
          ctx.shadowBlur = 0;
          ctx.fillStyle = 'rgba(28,10,10,.55)';
          ctx.fillRect(p.x, py2 + 9, p.w, 5);
          if (p.kind === 'boost') {
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 11px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('UP', p.x + p.w / 2, py2 + 6);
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

        // lava
        const lavaScreen = lavaY - camY;
        const lg = ctx.createLinearGradient(0, lavaScreen - 20, 0, H);
        lg.addColorStop(0, '#f59e0b');
        lg.addColorStop(0.3, '#ef4444');
        lg.addColorStop(1, '#7f1d1d');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.moveTo(0, H);
        ctx.lineTo(0, lavaScreen);
        for (let x = 0; x <= W; x += 20) {
          ctx.lineTo(x, lavaScreen + Math.sin(x * 0.05 + elapsed * 3) * 8);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(253,224,71,.5)';
        for (let x = 0; x <= W; x += 40) {
          ctx.beginPath();
          ctx.arc(x + Math.sin(elapsed * 2 + x) * 6, lavaScreen + 4, 4, 0, Math.PI * 2);
          ctx.fill();
        }

        // player
        const psy = py - camY;
        ctx.fillStyle = '#e2e8f0';
        ctx.shadowColor = '#f8fafc';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(px, psy, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#f59e0b';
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
        ctx.fillStyle = '#fbbf24';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`${Math.floor(height / 10)}m · ×${combo}`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.fillText(`BEST ${best}`, W - 18, 32);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#450a0a';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Height: ${Math.floor(height / 10)}`, 20, 30);
        ctx.fillStyle = '#a855f7';
        for (const p of plats) ctx.fillRect(p.x, p.y - camY, p.w, 12);
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath(); ctx.arc(px, py - camY, 14, 0, Math.PI * 2); ctx.fill();
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('LAVA LEAP', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('A/D or tap sides to steer · auto-bounce · green boosts · don’t touch lava', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.75)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Melted — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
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
        if (action === 'left') { dir = -1; vx = -230; }
        else if (action === 'right') { dir = 1; vx = 230; }
        else if (action === 'jump') vy = Math.min(vy, -280);
      }
    };
  }
};
export default engine;
