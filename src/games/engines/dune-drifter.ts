import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Dune Drifter — original GameVerse Studio desert endless runner.
   Hop dunes, collect water drops, avoid cacti and sinkholes.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Obstacle = { x: number; kind: 'cactus' | 'hole' | 'dune' };
type Pickup = { x: number; kind: 'water' | 'gem'; got: boolean };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let rx = 120, ry = H - 90, vy = 0, onGround = true, jumpHeld = false;
    let obstacles: Obstacle[] = [];
    let pickups: Pickup[] = [];
    let score = 0, best = bestScore.get('dune-drifter');
    let lives = 3, dist = 0, speed = 240, spawnT = 1;
    let water = 100, gems = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, invuln = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];
    const keys = new Set<string>();

    const GROUND = H - 70;

    const reset = () => {
      rx = 120; ry = GROUND; vy = 0; onGround = true; jumpHeld = false;
      obstacles = []; pickups = [];
      score = 0; lives = 3; dist = 0; speed = 240; spawnT = 1;
      water = 100; gems = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; invuln = 0;
      particles = []; floats = [];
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

    const jump = () => {
      if (onGround) {
        vy = -520;
        onGround = false;
        audio.beep(560, 0.08, 'triangle', 0.045, 780);
        burst(rx, GROUND, '#f59e0b', 8);
      }
    };

    const hurt = () => {
      if (invuln > 0) return;
      lives--;
      invuln = 1.2;
      shake = 12;
      burst(rx, ry - 20, '#f43f5e', 18);
      audio.chord([300, 220, 150], 0.16, 'sawtooth', 0.05);
      if (lives <= 0) {
        ended = true;
        if (score > best) { best = score; bestScore.submit('dune-drifter', score); }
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
        if (k === ' ' || k === 'ArrowUp' || k === 'w') {
          if (!jumpHeld) { jump(); jumpHeld = true; }
          e.preventDefault?.();
        }
        if (k === 'ArrowDown' || k === 's') {
          // fast-fall
          if (!onGround) vy = Math.max(vy, 480);
        }
      } else {
        keys.delete(k);
        if (k === ' ' || k === 'ArrowUp' || k === 'w') jumpHeld = false;
      }
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      jump();
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', onDown);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        invuln = Math.max(0, invuln - dt);
        speed = Math.min(480, 240 + dist * 0.04);
        dist += speed * dt;
        score += Math.floor(speed * dt * 0.5);
        water = Math.max(0, water - dt * 4);

        // physics
        vy += 1400 * dt;
        ry += vy * dt;
        if (ry >= GROUND) {
          ry = GROUND;
          vy = 0;
          if (!onGround) burst(rx, GROUND, '#d97706', 6);
          onGround = true;
        }

        // spawn
        spawnT -= dt;
        if (spawnT <= 0) {
          const roll = Math.random();
          const kind: Obstacle['kind'] = roll < 0.4 ? 'cactus' : roll < 0.7 ? 'hole' : 'dune';
          obstacles.push({ x: W + 40, kind });
          if (Math.random() < 0.55) {
            pickups.push({
              x: W + 40 + (Math.random() < 0.5 ? 0 : 70),
              kind: Math.random() < 0.65 ? 'water' : 'gem',
              got: false
            });
          }
          spawnT = Math.max(0.7, 1.5 - dist * 0.0006);
        }

        // move world
        for (const o of obstacles) o.x -= speed * dt;
        for (const p of pickups) p.x -= speed * dt;

        // collisions — player box
        const pl = rx - 16, pr = rx + 16;
        const pt = ry - 36, pb = ry;
        for (const o of obstacles) {
          if (o.x < pl - 30 || o.x > pr + 30) continue;
          if (o.kind === 'cactus') {
            if (o.x > pl && o.x < pr && pb > GROUND - 44 && pt < GROUND) {
              o.x = -999;
              hurt();
            }
          } else if (o.kind === 'hole') {
            if (o.x > pl - 20 && o.x < pr + 20 && onGround) {
              o.x = -999;
              hurt();
            }
          } else if (o.kind === 'dune') {
            // dune = auto boost ramp if running into it grounded? hurts if airborne low
            if (o.x > pl && o.x < pr && pb > GROUND - 20 && pt < GROUND && !onGround) {
              o.x = -999;
              hurt();
            }
          }
        }

        for (const p of pickups) {
          if (p.got) continue;
          if (Math.abs(p.x - rx) < 26 && Math.abs((p.kind === 'gem' ? GROUND - 60 : GROUND - 40) - (ry - 20)) < 50) {
            // approximate: pick up near player x regardless of small y offset
            if (Math.hypot(p.x - rx, (GROUND - (p.kind === 'gem' ? 60 : 40)) - (ry - 20)) < 44) {
              p.got = true;
              if (p.kind === 'water') {
                water = Math.min(100, water + 22);
                score += 15;
                floats.push({ x: p.x, y: GROUND - 50, text: '+💧', life: 0.6, col: '#22d3ee' });
                audio.beep(720, 0.05, 'sine', 0.04);
              } else {
                gems++;
                score += 50;
                floats.push({ x: p.x, y: GROUND - 70, text: '+50', life: 0.7, col: '#fde047' });
                audio.beep(980, 0.07, 'triangle', 0.05);
              }
              hooks.onScore(score);
            }
          }
        }

        // dehydration
        if (water <= 0) hurt();

        obstacles = obstacles.filter((o) => o.x > -80);
        pickups = pickups.filter((p) => p.x > -80 && !p.got);

        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 30 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        // desert sky
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#7c2d12');
        sky.addColorStop(0.45, '#f59e0b');
        sky.addColorStop(1, '#fef3c7');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);
        // sun
        ctx.fillStyle = '#fde68a';
        ctx.shadowColor = '#fbbf24';
        ctx.shadowBlur = 40;
        ctx.beginPath();
        ctx.arc(W - 120, 80, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        // dunes
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 40) {
          ctx.lineTo(x, GROUND - 10 + Math.sin(x * 0.02 + elapsed) * 8);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#b45309';
        ctx.fillRect(0, GROUND, W, H - GROUND);

        for (const o of obstacles) {
          if (o.x < -40 || o.x > W + 40) continue;
          if (o.kind === 'cactus') {
            ctx.fillStyle = '#16a34a';
            ctx.shadowColor = '#22c55e';
            ctx.shadowBlur = 8;
            ctx.fillRect(o.x - 6, GROUND - 44, 12, 44);
            ctx.fillRect(o.x - 16, GROUND - 34, 10, 8);
            ctx.fillRect(o.x + 6, GROUND - 28, 10, 8);
            ctx.shadowBlur = 0;
          } else if (o.kind === 'hole') {
            ctx.fillStyle = '#451a03';
            ctx.beginPath();
            ctx.ellipse(o.x, GROUND + 4, 30, 12, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 3;
            ctx.stroke();
          } else {
            ctx.fillStyle = '#ca8a04';
            ctx.beginPath();
            ctx.moveTo(o.x - 28, GROUND);
            ctx.lineTo(o.x, GROUND - 30);
            ctx.lineTo(o.x + 28, GROUND);
            ctx.closePath();
            ctx.fill();
          }
        }

        for (const p of pickups) {
          if (p.got || p.x < -30 || p.x > W + 30) continue;
          if (p.kind === 'water') {
            ctx.fillStyle = '#22d3ee';
            ctx.shadowColor = '#67e8f9';
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.moveTo(p.x, GROUND - 48);
            ctx.quadraticCurveTo(p.x + 10, GROUND - 36, p.x, GROUND - 28);
            ctx.quadraticCurveTo(p.x - 10, GROUND - 36, p.x, GROUND - 48);
            ctx.fill();
            ctx.shadowBlur = 0;
          } else {
            ctx.fillStyle = '#fde047';
            ctx.shadowColor = '#facc15';
            ctx.shadowBlur = 14;
            ctx.save();
            ctx.translate(p.x, GROUND - 60);
            ctx.rotate(elapsed * 2);
            ctx.fillRect(-8, -8, 16, 16);
            ctx.restore();
            ctx.shadowBlur = 0;
          }
        }

        // runner
        if (invuln <= 0 || Math.floor(elapsed * 12) % 2 === 0) {
          ctx.fillStyle = '#0ea5e9';
          ctx.shadowColor = '#22d3ee';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.ellipse(rx, ry - 18, 14, 20, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(rx + 6, ry - 26, 4, 0, Math.PI * 2);
          ctx.fill();
          // legs
          ctx.strokeStyle = '#0369a1';
          ctx.lineWidth = 4;
          ctx.beginPath();
          if (onGround) {
            const ph = Math.sin(elapsed * 14) * 10;
            ctx.moveTo(rx, ry - 4);
            ctx.lineTo(rx - 6 + ph, ry);
            ctx.moveTo(rx, ry - 4);
            ctx.lineTo(rx + 6 - ph, ry);
          } else {
            ctx.moveTo(rx, ry - 4);
            ctx.lineTo(rx - 8, ry + 2);
            ctx.moveTo(rx, ry - 4);
            ctx.lineTo(rx + 8, ry - 2);
          }
          ctx.stroke();
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.35);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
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

        // HUD
        ctx.fillStyle = 'rgba(15,23,42,.55)';
        ctx.fillRect(16, 12, 150, 44);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 24, 32);
        // water
        ctx.fillStyle = 'rgba(148,163,184,.4)';
        ctx.fillRect(24, 40, 130, 10);
        ctx.fillStyle = water > 30 ? '#22d3ee' : '#f43f5e';
        ctx.fillRect(24, 40, 130 * (water / 100), 10);

        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`${Math.floor(dist)}m · 💎${gems}`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = lives <= 1 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText('♥'.repeat(Math.max(0, lives)), W - 18, 32);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(80,60,30,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Lives: ${lives} Water: ${Math.floor(water)}`, 20, 30);
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(rx - 14, ry - 36, 28, 36);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('DUNE DRIFTER', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Space / tap to jump · dodge cacti & holes · grab 💧 before thirst', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Desert Won — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${Math.floor(dist)}m · 💎${gems} · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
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
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (!started) { if (action === 'jump') started = true; return; }
        if (ended) { if (action === 'jump') reset(); return; }
        if (action === 'jump') jump();
        else if (action === 'left') { /* optional back lean */ }
      }
    };
  }
};
export default engine;
