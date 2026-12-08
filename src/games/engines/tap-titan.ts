import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Tap Titan — original GameVerse Studio boss-rush clicker.
   Tap/click the titan's weak points before its slam meter fills.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type WeakPoint = { x: number; y: number; r: number; alive: boolean; flash: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let hp = 100, maxHp = 100;
    let score = 0, best = bestScore.get('tap-titan');
    let slam = 0, lives = 3, phase = 1;
    let points: WeakPoint[] = [];
    let shake = 0, elapsed = 0, spawnPt = 0;
    let paused = false, ended = false, started = false;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const makePoints = (n: number) => {
      points = Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        return {
          x: W / 2 + Math.cos(a) * (70 + Math.random() * 50),
          y: H / 2 - 20 + Math.sin(a) * (55 + Math.random() * 40),
          r: 22,
          alive: true,
          flash: 0
        };
      });
    };

    const reset = () => {
      hp = 100; maxHp = 100;
      score = 0; slam = 0; lives = 3; phase = 1;
      shake = 0; elapsed = 0; spawnPt = 0;
      paused = false; ended = false; started = false;
      particles = []; floats = [];
      makePoints(3);
      hooks.onScore(0);
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 60 + (i % 4) * 40;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 160) particles.splice(0, particles.length - 160);
    };

    const slamHit = () => {
      lives--;
      slam = 0;
      shake = 16;
      burst(W / 2, H / 2, '#f43f5e', 28);
      audio.chord([220, 160, 110], 0.2, 'sawtooth', 0.06);
      floats.push({ x: W / 2, y: H / 2, text: 'SLAM!', life: 0.9, col: '#f43f5e' });
      if (lives <= 0) {
        ended = true;
        if (score > best) { best = score; bestScore.submit('tap-titan', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
      } else {
        hooks.onScore(score);
      }
    };

    const onPointer = (e: PointerEvent) => {
      if (e.type !== 'pointerdown') return;
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const py = ((e.clientY - rect.top) * H) / (rect.height || rect.height);

      let hit = false;
      for (const p of points) {
        if (!p.alive) continue;
        if (Math.hypot(px - p.x, py - p.y) <= p.r + 8) {
          p.alive = false;
          p.flash = 0.3;
          hit = true;
          const dmg = 4 + phase;
          hp = Math.max(0, hp - dmg);
          slam = Math.max(0, slam - 14);
          score += 10 * phase;
          burst(p.x, p.y, '#22d3ee', 16);
          audio.beep(540 + Math.random() * 180, 0.06, 'triangle', 0.05);
          floats.push({ x: p.x, y: p.y, text: `-${dmg}`, life: 0.6, col: '#22d3ee' });
          hooks.onScore(score);
          break;
        }
      }
      if (!hit) {
        // whiff — slam gains a little
        slam = Math.min(100, slam + 3);
        audio.beep(160, 0.05, 'sine', 0.03);
      }

      if (hp <= 0) {
        // next phase / victory
        phase++;
        if (phase > 3) {
          ended = true;
          score += lives * 100;
          audio.chord([523, 659, 784, 1047], 0.18, 'triangle', 0.06);
          if (score > best) { best = score; bestScore.submit('tap-titan', score); }
          hooks.onScore(score);
          hooks.onEnd(score);
        } else {
          maxHp = 100 + phase * 40;
          hp = maxHp;
          slam = 10;
          makePoints(2 + phase);
          audio.chord([392, 523, 659], 0.14, 'triangle', 0.05);
          floats.push({ x: W / 2, y: H / 2 - 60, text: `PHASE ${phase}`, life: 1.2, col: '#fde047' });
          hooks.onScore(score);
        }
      } else if (points.every((p) => !p.alive)) {
        makePoints(2 + phase); // respawn weak points mid-phase
      }
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === ' ' || e.key === 'Enter') {
        // hit a random living weak point (keyboard play)
        const alive = points.filter((p) => p.alive);
        if (alive.length) {
          const fake = { clientX: 0, clientY: 0 };
          const p = alive[(Math.random() * alive.length) | 0];
          // reuse hit logic
          p.alive = false;
          const dmg = 4 + phase;
          hp = Math.max(0, hp - dmg);
          slam = Math.max(0, slam - 14);
          score += 10 * phase;
          burst(p.x, p.y, '#22d3ee', 16);
          audio.beep(600, 0.06, 'triangle', 0.05);
          hooks.onScore(score);
          void fake;
          if (hp <= 0) {
            phase++;
            if (phase > 3) {
              ended = true;
              score += lives * 100;
              if (score > best) { best = score; bestScore.submit('tap-titan', score); }
              hooks.onScore(score);
              hooks.onEnd(score);
            } else {
              maxHp = 100 + phase * 40;
              hp = maxHp;
              makePoints(2 + phase);
              hooks.onScore(score);
            }
          } else if (points.every((x) => !x.alive)) {
            makePoints(2 + phase);
          }
        }
        e.preventDefault?.();
      }
    };
    canvas.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        slam += dt * (4 + phase * 2.2);
        if (slam >= 100) slamHit();
        spawnPt += dt;
        for (const p of points) if (p.flash > 0) p.flash -= dt;
        score += Math.floor(dt * 3);
        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 36 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.6);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#1a0505');
        bg.addColorStop(1, '#0a0614');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // titan body
        const bob = Math.sin(elapsed * 2.2) * 8;
        const tg = ctx.createRadialGradient(W / 2, H / 2 - 30 + bob, 40, W / 2, H / 2 + bob, 160);
        tg.addColorStop(0, '#581c87');
        tg.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = tg;
        ctx.shadowColor = '#a855f7';
        ctx.shadowBlur = 30;
        ctx.beginPath();
        ctx.ellipse(W / 2, H / 2 + 10 + bob, 130, 120, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        // eyes
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.ellipse(W / 2 - 45, H / 2 - 30 + bob, 16, 10, -0.3, 0, Math.PI * 2);
        ctx.ellipse(W / 2 + 45, H / 2 - 30 + bob, 16, 10, 0.3, 0, Math.PI * 2);
        ctx.fill();

        // weak points
        for (const p of points) {
          if (!p.alive && p.flash <= 0) continue;
          const col = p.alive ? '#22d3ee' : 'rgba(34,211,238,.35)';
          ctx.fillStyle = col;
          ctx.shadowColor = '#22d3ee';
          ctx.shadowBlur = p.alive ? 18 : 0;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = 'rgba(255,255,255,.7)';
          ctx.lineWidth = 2;
          ctx.stroke();
          if (p.alive) {
            ctx.fillStyle = '#04222a';
            ctx.font = 'bold 16px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('✦', p.x, p.y + 1);
          }
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.9);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 20px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(f.text, f.x, f.y);
        }
        ctx.globalAlpha = 1;

        // titan HP
        ctx.fillStyle = 'rgba(148,163,184,.3)';
        ctx.fillRect(140, 20, W - 280, 16);
        const hpCol = hp / maxHp > 0.4 ? '#34d399' : '#f43f5e';
        ctx.fillStyle = hpCol;
        ctx.fillRect(140, 20, (W - 280) * (hp / maxHp), 16);
        ctx.strokeStyle = 'rgba(255,255,255,.3)';
        ctx.strokeRect(140, 20, W - 280, 16);

        // slam meter
        ctx.fillStyle = 'rgba(148,163,184,.25)';
        ctx.fillRect(140, H - 36, W - 280, 12);
        ctx.fillStyle = slam > 70 ? '#f43f5e' : '#f59e0b';
        ctx.fillRect(140, H - 36, (W - 280) * (slam / 100), 12);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#a855f7';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.fillText(`PHASE ${phase}/3`, W / 2, 54);
        ctx.textAlign = 'right';
        ctx.fillStyle = lives <= 1 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText('♥'.repeat(Math.max(0, lives)), W - 18, 32);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#0a0614';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} HP: ${hp} Slam: ${Math.floor(slam)} Lives: ${lives}`, 20, 30);
        for (const p of points) {
          if (!p.alive) continue;
          ctx.fillStyle = '#22d3ee';
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        }
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('TAP TITAN', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Click the glowing weak points · don’t let the slam meter fill · 3 phases', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Titan Fallen — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Space / Restart for rematch' : 'Press P to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        canvas.removeEventListener('pointerdown', onPointer);
        window.removeEventListener('keydown', key);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (down && action === 'jump') {
          if (!started) started = true;
          else if (ended) reset();
          else {
            const alive = points.filter((p) => p.alive);
            if (alive.length) {
              const ev = new MouseEvent('pointerdown');
              void ev;
              // simulate hit on first alive point
              const p = alive[0];
              p.alive = false;
              hp = Math.max(0, hp - (4 + phase));
              slam = Math.max(0, slam - 14);
              score += 10 * phase;
              hooks.onScore(score);
              if (hp <= 0) {
                phase++;
                if (phase > 3) {
                  ended = true;
                  score += lives * 100;
                  if (score > best) { best = score; bestScore.submit('tap-titan', score); }
                  hooks.onEnd(score);
                } else {
                  maxHp = 100 + phase * 40;
                  hp = maxHp;
                  makePoints(2 + phase);
                }
              } else if (points.every((x) => !x.alive)) {
                makePoints(2 + phase);
              }
            }
          }
        }
      }
    };
  }
};
export default engine;
