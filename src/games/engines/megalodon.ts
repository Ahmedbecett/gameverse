import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Megalodon — original GameVerse Studio shark hunt.
   Eat fish to grow, dodge depth charges, become the apex predator.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Fish = { x: number; y: number; vx: number; vy: number; size: number; edible: boolean };
type Charge = { x: number; y: number; t: number; r: number; boom: boolean };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let shark = { x: W / 3, y: H / 2, dir: 1, size: 18 };
    let fishes: Fish[] = [];
    let charges: Charge[] = [];
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let score = 0, best = bestScore.get('megalodon');
    let growth = 0, level = 1, chargeT = 3;
    let lives = 3;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, invuln = 0;
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];
    const keys = new Set<string>();

    const spawnFish = () => {
      const fromLeft = Math.random() < 0.5;
      const size = 6 + Math.random() * 14;
      fishes.push({
        x: fromLeft ? -20 : W + 20,
        y: 50 + Math.random() * (H - 100),
        vx: (fromLeft ? 1 : -1) * (40 + Math.random() * 60 + level * 5),
        vy: (Math.random() - 0.5) * 20,
        size,
        edible: size <= shark.size + 4
      });
    };

    const reset = () => {
      shark = { x: W / 3, y: H / 2, dir: 1, size: 18 };
      fishes = []; charges = [];
      score = 0; growth = 0; level = 1; chargeT = 3; lives = 3;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; invuln = 0;
      particles = []; floats = []; keys.clear();
      for (let i = 0; i < 8; i++) spawnFish();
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

    const hurt = () => {
      if (invuln > 0) return;
      lives--;
      invuln = 1.4;
      shake = 14;
      burst(shark.x, shark.y, '#f43f5e', 20);
      audio.chord([300, 220, 150], 0.16, 'sawtooth', 0.05);
      if (lives <= 0) {
        ended = true;
        if (score > best) { best = score; bestScore.submit('megalodon', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
      } else hooks.onScore(score);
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
      } else keys.delete(k);
    };
    const onMove = (e: PointerEvent) => {
      if (ended || paused || !started) return;
      const rect = canvas.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const ny = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      if (nx > shark.x + 5) shark.dir = 1;
      else if (nx < shark.x - 5) shark.dir = -1;
      shark.x = Math.max(40, Math.min(W - 40, nx));
      shark.y = Math.max(50, Math.min(H - 40, ny));
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      onMove(e);
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        level = 1 + Math.floor(score / 200);
        shake = Math.max(0, shake - dt * 16);
        invuln = Math.max(0, invuln - dt);

        const speed = 220 + shark.size * 2;
        if (keys.has('ArrowLeft') || keys.has('a')) { shark.x -= speed * dt; shark.dir = -1; }
        if (keys.has('ArrowRight') || keys.has('d')) { shark.x += speed * dt; shark.dir = 1; }
        if (keys.has('ArrowUp') || keys.has('w')) shark.y -= speed * dt;
        if (keys.has('ArrowDown') || keys.has('s')) shark.y += speed * dt;
        shark.x = Math.max(40, Math.min(W - 40, shark.x));
        shark.y = Math.max(50, Math.min(H - 40, shark.y));

        if (fishes.length < 10 && Math.random() < dt * 2) spawnFish();

        for (const f of fishes) {
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          if (f.y < 40 || f.y > H - 30) f.vy *= -1;
          f.edible = f.size <= shark.size + 4;
          if (Math.hypot(f.x - shark.x, f.y - shark.y) < shark.size + f.size) {
            if (f.edible) {
              f.size = -999;
              growth++;
              score += Math.round(f.size > 0 ? f.size * 2 : 10);
              burst(f.x, f.y, '#22d3ee', 10);
              audio.beep(700 + Math.min(400, growth * 10), 0.05, 'triangle', 0.04);
              floats.push({ x: f.x, y: f.y, text: '+', life: 0.4, col: '#fde047' });
              if (growth >= 8) {
                growth = 0;
                shark.size = Math.min(42, shark.size + 4);
                score += 100;
                audio.chord([523, 659, 784], 0.1, 'triangle', 0.045);
                floats.push({ x: shark.x, y: shark.y - 30, text: 'GROW!', life: 0.8, col: '#34d399' });
              }
              hooks.onScore(score);
            } else {
              // big fish hurts
              hurt();
              f.size = -999;
              if (ended) break;
            }
          }
        }
        fishes = fishes.filter((f) => f.size > 0 && f.x > -40 && f.x < W + 40);

        // depth charges
        chargeT -= dt;
        if (chargeT <= 0) {
          chargeT = Math.max(1.4, 3.5 - level * 0.2);
          charges.push({
            x: 60 + Math.random() * (W - 120),
            y: 40,
            t: 0,
            r: 70 + Math.random() * 30,
            boom: false
          });
        }
        for (const c of charges) {
          c.t += dt;
          if (!c.boom && c.t > 1.6) {
            c.boom = true;
            burst(c.x, c.y + 20, '#f59e0b', 24);
            shake = 12;
            audio.chord([200, 150, 100], 0.14, 'square', 0.05);
            if (Math.hypot(c.x - shark.x, c.y + 20 - shark.y) < c.r) {
              hurt();
              if (ended) break;
            }
          }
        }
        charges = charges.filter((c) => c.t < 2.4);

        score += Math.floor(dt * 3);
        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 30 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const og = ctx.createLinearGradient(0, 0, 0, H);
        og.addColorStop(0, '#0c4a6e');
        og.addColorStop(1, '#020617');
        ctx.fillStyle = og;
        ctx.fillRect(0, 0, W, H);
        // light rays
        ctx.fillStyle = 'rgba(125,211,252,.08)';
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.moveTo(80 + i * 160, 0);
          ctx.lineTo(140 + i * 160, 0);
          ctx.lineTo(220 + i * 160, H);
          ctx.lineTo(60 + i * 160, H);
          ctx.closePath();
          ctx.fill();
        }
        // bubbles
        ctx.strokeStyle = 'rgba(226,232,240,.25)';
        for (let i = 0; i < 20; i++) {
          const bx = (i * 71 + Math.sin(elapsed + i) * 12) % W;
          const by = H - ((i * 43 + elapsed * 30) % H);
          ctx.beginPath();
          ctx.arc(bx, by, 3 + (i % 3), 0, Math.PI * 2);
          ctx.stroke();
        }

        for (const c of charges) {
          if (c.boom) {
            const t = (c.t - 1.6) / 0.8;
            ctx.strokeStyle = `rgba(245,158,11,${1 - t})`;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(c.x, c.y + 20, c.r * t, 0, Math.PI * 2);
            ctx.stroke();
          } else {
            ctx.fillStyle = '#78350f';
            ctx.beginPath();
            ctx.arc(c.x, c.y + c.t * 40, 12, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#f43f5e';
            ctx.beginPath();
            ctx.arc(c.x, c.y + c.t * 40, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        for (const f of fishes) {
          ctx.fillStyle = f.edible ? '#fde047' : '#64748b';
          ctx.shadowColor = f.edible ? '#facc15' : 'transparent';
          ctx.shadowBlur = f.edible ? 8 : 0;
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.scale(f.vx > 0 ? 1 : -1, 1);
          ctx.beginPath();
          ctx.ellipse(0, 0, f.size, f.size * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(-f.size, 0);
          ctx.lineTo(-f.size - f.size * 0.5, -f.size * 0.4);
          ctx.lineTo(-f.size - f.size * 0.5, f.size * 0.4);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          ctx.shadowBlur = 0;
        }

        // shark
        if (invuln <= 0 || Math.floor(elapsed * 12) % 2 === 0) {
          ctx.save();
          ctx.translate(shark.x, shark.y);
          ctx.scale(shark.dir, 1);
          // tail
          ctx.fillStyle = '#475569';
          ctx.beginPath();
          ctx.moveTo(-shark.size, 0);
          ctx.lineTo(-shark.size - 16, -shark.size * 0.7);
          ctx.lineTo(-shark.size - 16, shark.size * 0.7);
          ctx.closePath();
          ctx.fill();
          // body
          ctx.fillStyle = '#64748b';
          ctx.shadowColor = '#94a3b8';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.ellipse(0, 0, shark.size + 8, shark.size * 0.6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          // belly
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.ellipse(4, shark.size * 0.2, shark.size * 0.7, shark.size * 0.3, 0, 0, Math.PI * 2);
          ctx.fill();
          // eye
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(shark.size * 0.55, -shark.size * 0.15, 3, 0, Math.PI * 2);
          ctx.fill();
          // dorsal fin
          ctx.fillStyle = '#475569';
          ctx.beginPath();
          ctx.moveTo(-4, -shark.size * 0.5);
          ctx.lineTo(6, -shark.size - 10);
          ctx.lineTo(14, -shark.size * 0.5);
          ctx.closePath();
          ctx.fill();
          // teeth
          ctx.fillStyle = '#fff';
          for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.moveTo(shark.size * 0.3 + i * 6, shark.size * 0.25);
            ctx.lineTo(shark.size * 0.3 + i * 6 + 3, shark.size * 0.45);
            ctx.lineTo(shark.size * 0.3 + i * 6 + 6, shark.size * 0.25);
            ctx.fill();
          }
          ctx.restore();
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 16px system-ui, sans-serif';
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
        ctx.fillText(`SIZE ${shark.size} · ${growth}/8 TO GROW`, W / 2, 32);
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
        ctx.fillStyle = '#020617';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Size: ${shark.size} Lives: ${lives}`, 20, 30);
        ctx.fillStyle = '#64748b';
        ctx.beginPath(); ctx.ellipse(shark.x, shark.y, shark.size, shark.size * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('MEGALODON', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Mouse / WASD to swim · eat small fish to grow · dodge big fish & depth charges', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.75)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Apex Fallen — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `Size ${shark.size} · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', key);
        window.removeEventListener('keyup', key);
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerdown', onDown);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (!started) { if (action === 'jump') started = true; return; }
        if (ended) { if (action === 'jump') reset(); return; }
        if (action === 'left') { shark.x = Math.max(40, shark.x - 36); shark.dir = -1; }
        else if (action === 'right') { shark.x = Math.min(W - 40, shark.x + 36); shark.dir = 1; }
        else if (action === 'jump') shark.y = Math.max(50, shark.y - 36);
      }
    };
  }
};
export default engine;
