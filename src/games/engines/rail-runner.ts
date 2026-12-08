import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Rail Runner — original GameVerse Studio subway-style dodger.
   Switch three rails, jump barriers, slide under signs, grab coins.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Hazard = { rail: number; z: number; kind: 'low' | 'high' | 'train' };
type Coin = { rail: number; z: number; got: boolean };

const RAILS = 3;
const GROUND = H - 70;
const railX = (r: number) => W / 2 + (r - 1) * 130;

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let rail = 1, curX = railX(1);
    let jumpH = 0, jumpV = 0, jumping = false;
    let sliding = false, slideT = 0;
    let hazards: Hazard[] = [];
    let coins: Coin[] = [];
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let score = 0, best = bestScore.get('rail-runner');
    let lives = 3, dist = 0, speed = 0.5, spawnT = 1, coinCount = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, invuln = 0;
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];
    const keys = new Set<string>();

    const reset = () => {
      rail = 1; curX = railX(1);
      jumpH = 0; jumpV = 0; jumping = false;
      sliding = false; slideT = 0;
      hazards = []; coins = [];
      score = 0; lives = 3; dist = 0; speed = 0.5; spawnT = 1; coinCount = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; invuln = 0;
      particles = []; floats = []; keys.clear();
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

    const doJump = () => {
      if (!jumping && !sliding) {
        jumping = true;
        jumpV = -560;
        jumpH = 1;
        audio.beep(520, 0.07, 'triangle', 0.04);
      }
    };
    const doSlide = () => {
      if (!jumping && !sliding) {
        sliding = true;
        slideT = 0.55;
        audio.beep(280, 0.06, 'square', 0.035);
      }
    };
    const moveRail = (d: number) => {
      const n = Math.max(0, Math.min(RAILS - 1, rail + d));
      if (n !== rail) {
        rail = n;
        audio.beep(440 + rail * 50, 0.04, 'sine', 0.03);
      }
    };

    const hurt = () => {
      if (invuln > 0) return;
      lives--;
      invuln = 1.2;
      shake = 14;
      burst(curX, GROUND - 30, '#f43f5e', 20);
      audio.chord([300, 220, 150], 0.16, 'sawtooth', 0.05);
      if (lives <= 0) {
        ended = true;
        if (score > best) { best = score; bestScore.submit('rail-runner', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
      } else hooks.onScore(score);
    };

    const spawn = () => {
      const r = (Math.random() * RAILS) | 0;
      const roll = Math.random();
      if (roll < 0.65) {
        const kind: Hazard['kind'] = roll < 0.25 ? 'low' : roll < 0.45 ? 'high' : 'train';
        hazards.push({ rail: r, z: -0.1, kind });
        if (Math.random() < 0.35) {
          const r2 = (r + 1 + ((Math.random() * (RAILS - 1)) | 0)) % RAILS;
          if (r2 !== r) hazards.push({ rail: r2, z: -0.1, kind: Math.random() < 0.5 ? 'low' : 'high' });
        }
      } else {
        for (let i = 0; i < 3; i++) coins.push({ rail: r, z: -0.1 - i * 0.12, got: false });
      }
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      keys.add(e.key);
      if (e.key === 'ArrowLeft' || e.key === 'a') moveRail(-1);
      if (e.key === 'ArrowRight' || e.key === 'd') moveRail(1);
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === ' ') { doJump(); e.preventDefault?.(); }
      if (e.key === 'ArrowDown' || e.key === 's') doSlide();
    };
    const keyUp = (e: KeyboardEvent) => keys.delete(e.key);
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      const rect = canvas.getBoundingClientRect();
      const py = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      if (py > H * 0.55) {
        if (px < W * 0.35) moveRail(-1);
        else if (px > W * 0.65) moveRail(1);
        else doSlide();
      } else doJump();
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', keyUp);
    canvas.addEventListener('pointerdown', onDown);

    const loop = rafLoop((dt) => {
      curX += (railX(rail) - curX) * Math.min(1, dt * 16);
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        invuln = Math.max(0, invuln - dt);
        speed = Math.min(1.1, 0.5 + dist * 0.00004);
        dist += speed * dt * 100;
        score += Math.floor(speed * dt * 35);

        if (jumping) {
          jumpV += 1400 * dt;
          jumpH += jumpV * dt;
          if (jumpH <= 0) {
            jumpH = 0;
            jumping = false;
            jumpV = 0;
          }
        }
        if (sliding) {
          slideT -= dt;
          if (slideT <= 0) sliding = false;
        }

        for (const h of hazards) h.z += speed * dt;
        for (const c of coins) c.z += speed * dt;

        for (const h of hazards) {
          if (h.z < 0.9 || h.z > 1.05 || h.rail !== rail) continue;
          if (h.kind === 'low') {
            h.z = 2;
            if (jumpH < 40) {
              hurt();
              if (ended) break;
            }
          } else if (h.kind === 'high') {
            h.z = 2;
            if (!sliding) {
              hurt();
              if (ended) break;
            }
          } else {
            h.z = 2;
            hurt();
            if (ended) break;
          }
        }

        for (const c of coins) {
          if (c.got || c.z < 0.9 || c.z > 1.05) continue;
          if (c.rail === rail) {
            c.got = true;
            coinCount++;
            score += 20;
            burst(curX, GROUND - 40 - jumpH, '#fde047', 8);
            audio.beep(880, 0.05, 'triangle', 0.04);
            floats.push({ x: curX, y: GROUND - 70, text: '+20', life: 0.5, col: '#fde047' });
            hooks.onScore(score);
          }
        }

        hazards = hazards.filter((h) => h.z < 1.2);
        coins = coins.filter((c) => c.z < 1.2 && !c.got);

        spawnT -= dt;
        if (spawnT <= 0) {
          spawn();
          spawnT = Math.max(0.65, 1.3 - speed * 0.5);
        }

        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 30 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0f172a');
        bg.addColorStop(1, '#312e81');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        ctx.fillStyle = '#1e293b';
        for (let i = 0; i < 12; i++) {
          const bw = 40 + (i % 4) * 20;
          const bh = 80 + ((i * 37) % 120);
          const bx = ((i * 71 + dist * 20) % (W + 60)) - 30;
          ctx.fillRect(bx, GROUND - 40 - bh, bw, bh);
          ctx.fillStyle = 'rgba(253,224,71,.35)';
          for (let wy = 0; wy < 3; wy++)
            for (let wx = 0; wx < 2; wx++)
              if ((i + wx + wy) % 3 === 0)
                ctx.fillRect(bx + 8 + wx * 14, GROUND - 50 - bh + wy * 22, 8, 12);
          ctx.fillStyle = '#1e293b';
        }

        ctx.fillStyle = '#334155';
        ctx.fillRect(0, GROUND, W, H - GROUND);
        for (let r = 0; r < RAILS; r++) {
          const x = railX(r);
          ctx.strokeStyle = r === rail ? 'rgba(56,189,248,.7)' : 'rgba(148,163,184,.4)';
          ctx.lineWidth = r === rail ? 4 : 3;
          ctx.beginPath();
          ctx.moveTo(x, 40);
          ctx.lineTo(x, GROUND);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(100,116,139,.4)';
          ctx.lineWidth = 2;
          for (let t = 0; t < 8; t++) {
            const ty = 50 + t * 50 + ((dist * 80) % 50);
            ctx.beginPath();
            ctx.moveTo(x - 20, ty);
            ctx.lineTo(x + 20, ty);
            ctx.stroke();
          }
        }

        for (const c of coins) {
          if (c.got || c.z < -0.05 || c.z > 1.15) continue;
          const t = Math.max(0, c.z);
          const x = railX(c.rail);
          const y = GROUND - 50;
          const scale = 0.4 + t * 0.8;
          ctx.fillStyle = '#fde047';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 12 * scale;
          ctx.beginPath();
          ctx.ellipse(x, y, 12 * scale, 12 * scale, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#b45309';
          ctx.font = `bold ${14 * scale}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('¢', x, y + 1);
        }

        for (const h of hazards) {
          if (h.z < -0.05 || h.z > 1.15) continue;
          const t = Math.max(0, h.z);
          const x = railX(h.rail);
          const scale = 0.35 + t * 0.95;
          if (h.kind === 'low') {
            ctx.fillStyle = '#f59e0b';
            ctx.shadowColor = '#fbbf24';
            ctx.shadowBlur = 10;
            ctx.fillRect(x - 30 * scale, GROUND - 22 * scale, 60 * scale, 22 * scale);
            ctx.fillStyle = '#fff';
            for (let i = 0; i < 3; i++)
              ctx.fillRect(x - 24 * scale + i * 18 * scale, GROUND - 18 * scale, 8 * scale, 14 * scale);
            ctx.shadowBlur = 0;
          } else if (h.kind === 'high') {
            ctx.fillStyle = '#a855f7';
            ctx.shadowColor = '#c084fc';
            ctx.shadowBlur = 10;
            ctx.fillRect(x - 36 * scale, GROUND - 90 * scale, 72 * scale, 28 * scale);
            ctx.fillStyle = '#64748b';
            ctx.fillRect(x - 36 * scale, GROUND - 62 * scale, 5 * scale, 62 * scale);
            ctx.fillRect(x + 31 * scale, GROUND - 62 * scale, 5 * scale, 62 * scale);
            ctx.shadowBlur = 0;
          } else {
            ctx.fillStyle = '#ef4444';
            ctx.shadowColor = '#f87171';
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.roundRect?.(x - 40 * scale, GROUND - 110 * scale, 80 * scale, 110 * scale, 10 * scale);
            ctx.fill();
            ctx.fillStyle = '#fee2e2';
            ctx.fillRect(x - 28 * scale, GROUND - 95 * scale, 56 * scale, 30 * scale);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(x - 28 * scale, GROUND - 40 * scale, 56 * scale, 14 * scale);
            ctx.shadowBlur = 0;
          }
        }

        const py = GROUND - jumpH - (sliding ? 12 : 36);
        const phh = sliding ? 20 : 40;
        if (invuln <= 0 || Math.floor(elapsed * 14) % 2 === 0) {
          ctx.fillStyle = '#22d3ee';
          ctx.shadowColor = '#67e8f9';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.roundRect?.(curX - 14, py, 28, phh, 8);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(curX, py + 12, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#22d3ee';
          ctx.beginPath();
          ctx.arc(curX + 3, py + 10, 3, 0, Math.PI * 2);
          ctx.fill();
          if (!jumping && !sliding) {
            ctx.strokeStyle = '#0891b2';
            ctx.lineWidth = 4;
            const ph2 = Math.sin(elapsed * 16) * 8;
            ctx.beginPath();
            ctx.moveTo(curX, py + phh);
            ctx.lineTo(curX - 6 + ph2, py + phh + 10);
            ctx.moveTo(curX, py + phh);
            ctx.lineTo(curX + 6 - ph2, py + phh + 10);
            ctx.stroke();
          }
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.35);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.5);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 15px system-ui, sans-serif';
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
        ctx.fillText(`¢ ${coinCount} · ${Math.floor(dist)}m`, W / 2, 32);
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
        ctx.fillStyle = '#312e81';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Lives: ${lives} Coins: ${coinCount}`, 20, 30);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(curX - 14, GROUND - 40, 28, 40);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('RAIL RUNNER', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('A/D switch rails · ↑/tap jump under · ↓ slide over · grab coins', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.75)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Derailed — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `¢ ${coinCount} · ${Math.floor(dist)}m · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', key);
        window.removeEventListener('keyup', keyUp);
        canvas.removeEventListener('pointerdown', onDown);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (!started) { if (action === 'jump') started = true; return; }
        if (ended) { if (action === 'jump') reset(); return; }
        if (action === 'left') moveRail(-1);
        else if (action === 'right') moveRail(1);
        else if (action === 'jump') doJump();
      }
    };
  }
};
export default engine;
