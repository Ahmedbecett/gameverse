import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Ninja Wall — original GameVerse Studio one-button wall climber.
   Time wall-jumps to climb forever, collect shuriken, dodge falling debris.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Platform = { x: number; y: number; w: number; side: 'L' | 'R' };
type Debris = { x: number; y: number; vy: number; alive: boolean };
type Star = { x: number; y: number; got: boolean };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let ninjaX = W / 2, ninjaY = H - 80, vx = 0, vy = 0;
    let onWall: 'L' | 'R' | null = null, facing = 1;
    let platforms: Platform[] = [];
    let debris: Debris[] = [];
    let stars: Star[] = [];
    let height = 0, camY = 0, score = 0, best = bestScore.get('ninja-wall');
    let starsGot = 0, combo = 0, comboT = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, debrisT = 1.5, starT = 1;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    const keys = new Set<string>();
    let wallCd = 0;

    const WALL_L = 40;
    const WALL_R = W - 40;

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
      ninjaX = W / 2; ninjaY = H - 80; vx = 0; vy = 0;
      onWall = null; facing = 1;
      platforms = [
        { x: W / 2 - 70, y: H - 50, w: 140, side: 'L' }
      ];
      debris = []; stars = [];
      height = 0; camY = 0; score = 0; starsGot = 0; combo = 0; comboT = 0;
      paused = false; ended = false; started = false; endedFired = false;
      shake = 0; elapsed = 0; debrisT = 2; starT = 1.2;
      particles = []; keys.clear(); wallCd = 0;
      hooks.onScore(0);
      // generate initial climb
      for (let i = 0; i < 8; i++) spawnPlat(-i * 90);
    };

    const spawnPlat = (offsetY: number) => {
      const side: 'L' | 'R' = Math.random() < 0.5 ? 'L' : 'R';
      const w = 90 + Math.random() * 50;
      const x = side === 'L' ? WALL_L : WALL_R - w;
      platforms.push({ x, y: ninjaY - 120 + offsetY, w, side });
      if (Math.random() < 0.4) {
        stars.push({ x: x + w / 2, y: ninjaY - 150 + offsetY, got: false });
      }
    };

    const jump = () => {
      if (!started || paused || ended) return;
      audio.unlock();
      if (onWall) {
        vy = -480;
        vx = onWall === 'L' ? 320 : -320;
        facing = onWall === 'L' ? 1 : -1;
        onWall = null;
        wallCd = 0.15;
        audio.beep(520, 0.07, 'triangle', 0.04, 780);
        burst(ninjaX, ninjaY, '#22d3ee', 8);
      } else if (wallCd <= 0) {
        // double jump once
        if (!keys.has('used-jump')) {
          vy = -420;
          keys.add('used-jump');
          audio.beep(440, 0.06, 'sine', 0.035, 660);
        }
      }
    };

    let endedFired = false;
    const dieOnce = () => {
      if (endedFired) return;
      endedFired = true;
      ended = true;
      shake = 14;
      audio.chord([320, 240, 150], 0.22, 'sawtooth', 0.05);
      burst(ninjaX, ninjaY, '#f43f5e', 24);
      if (score > best) { best = score; bestScore.submit('ninja-wall', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      const k = e.key;
      if (down) {
        if (ended) { if (k === ' ' || k === 'Enter') { endedFired = false; reset(); } return; }
        if (!started) { if (k === ' ' || k === 'Enter') { started = true; return; } }
        if (k === 'p' || k === 'P') { paused = !paused; return; }
        if (k === ' ' || k === 'ArrowUp' || k === 'w') { jump(); e.preventDefault?.(); }
        if (k === 'ArrowLeft' || k === 'a') keys.add('left');
        if (k === 'ArrowRight' || k === 'd') keys.add('right');
      } else {
        keys.delete(k);
        if (k === 'ArrowLeft' || k === 'a') keys.delete('left');
        if (k === 'ArrowRight' || k === 'd') keys.delete('right');
      }
    };
    const pointer = (e: PointerEvent) => {
      if (ended) { endedFired = false; reset(); return; }
      if (!started) { started = true; return; }
      jump();
    };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', pointer);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (wallCd > 0) wallCd -= dt;
        if (comboT > 0) { comboT -= dt; if (comboT <= 0) combo = 0; }

        // horizontal air control
        if (!onWall) {
          if (keys.has('left')) { vx -= 600 * dt; facing = -1; }
          if (keys.has('right')) { vx += 600 * dt; facing = 1; }
          vx *= 0.92;
          vy += 1100 * dt;
        } else {
          // wall slide
          vy = Math.min(vy + 200 * dt, 120);
          if (keys.has(onWall === 'L' ? 'right' : 'left')) {
            const wside = onWall;
            onWall = null;
            vx = wside === 'L' ? 200 : -200;
          }
        }

        ninjaX += vx * dt;
        ninjaY += vy * dt;

        // walls
        if (ninjaX < WALL_L + 16) {
          ninjaX = WALL_L + 16;
          if (vy > 0 || keys.has('left')) {
            onWall = 'L';
            vx = 0;
            facing = 1;
            keys.delete('used-jump');
          }
        }
        if (ninjaX > WALL_R - 16) {
          ninjaX = WALL_R - 16;
          if (vy > 0 || keys.has('right')) {
            onWall = 'R';
            vx = 0;
            facing = -1;
            keys.delete('used-jump');
          }
        }

        // platforms
        if (vy >= 0) {
          for (const p of platforms) {
            if (ninjaX > p.x && ninjaX < p.x + p.w && ninjaY + 18 > p.y && ninjaY + 18 < p.y + 16 && vy > 0) {
              ninjaY = p.y - 18;
              vy = -360;
              vx = p.side === 'L' ? 80 : -80;
              keys.delete('used-jump');
              audio.beep(400, 0.05, 'square', 0.03);
            }
          }
        }

        // height / camera
        const climbed = Math.max(0, (H - 80) - ninjaY);
        if (climbed > height) {
          const gain = climbed - height;
          height = climbed;
          score += Math.floor(gain / 4);
          camY = ninjaY - H * 0.45;
          hooks.onScore(score);
        }

        // keep spawning above
        const topPlat = Math.min(...platforms.map((p) => p.y));
        while (topPlat > camY - 200) {
          spawnPlat(0);
          // move newly added up
          const np = platforms[platforms.length - 1];
          np.y = topPlat - 90 - Math.random() * 40;
          if (stars.length && Math.random() < 0.5) {
            // already handled in spawnPlat sometimes
          }
          break;
        }
        // simpler: ensure platforms exist near top
        if (platforms.length < 10) spawnPlat(-200);

        // cull below
        platforms = platforms.filter((p) => p.y < camY + H + 80);
        stars = stars.filter((s) => s.y < camY + H + 80);

        // debris
        debrisT -= dt;
        if (debrisT <= 0) {
          debrisT = Math.max(0.5, 1.8 - height * 0.0008);
          const dx = WALL_L + 30 + Math.random() * (W - WALL_L * 2 - 60);
          debris.push({ x: dx, y: camY - 30, vy: 180 + Math.random() * 120, alive: true });
        }
        for (const d of debris) {
          if (!d.alive) continue;
          d.vy += 200 * dt;
          d.y += d.vy * dt;
          if (Math.hypot(d.x - ninjaX, d.y - ninjaY) < 24) {
            d.alive = false;
            dieOnce();
          }
          if (d.y > camY + H + 50) d.alive = false;
        }
        debris = debris.filter((d) => d.alive);

        // stars
        for (const s of stars) {
          if (s.got) continue;
          if (Math.hypot(s.x - ninjaX, s.y - ninjaY) < 28) {
            s.got = true;
            starsGot++;
            combo++;
            comboT = 2;
            score += 25 + Math.min(30, combo * 5);
            audio.beep(760 + Math.min(combo, 10) * 30, 0.05, 'sine', 0.04);
            burst(s.x, s.y, '#fde047', 10);
            hooks.onScore(score);
          }
        }

        // fall death
        if (ninjaY > camY + H + 40) dieOnce();

        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#1a0a18');
        bg.addColorStop(1, '#0f1428');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // walls
        ctx.fillStyle = '#1e1b33';
        ctx.fillRect(0, 0, WALL_L, H);
        ctx.fillRect(WALL_R, 0, W - WALL_R, H);
        ctx.fillStyle = 'rgba(148,163,184,.3)';
        ctx.fillRect(WALL_L - 4, 0, 4, H);
        ctx.fillRect(WALL_R, 0, 4, H);
        // brick pattern
        ctx.strokeStyle = 'rgba(15,23,42,.5)';
        for (let y = ((-camY) % 40) - 40; y < H; y += 40) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WALL_L, y); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(WALL_R, y); ctx.lineTo(W, y); ctx.stroke();
        }

        for (const p of platforms) {
          const py = p.y - camY;
          if (py < -30 || py > H + 30) continue;
          ctx.fillStyle = p.side === 'L' ? '#22d3ee' : '#a855f7';
          ctx.shadowColor = ctx.fillStyle as string;
          ctx.shadowBlur = 10;
          ctx.fillRect(p.x, py, p.w, 12);
          ctx.shadowBlur = 0;
          ctx.fillStyle = 'rgba(15,23,42,.5)';
          ctx.fillRect(p.x, py + 10, p.w, 4);
        }

        for (const s of stars) {
          if (s.got) continue;
          const sy = s.y - camY;
          ctx.fillStyle = '#fde047';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          for (let i = 0; i < 5; i++) {
            const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
            const r1 = 11, r2 = 4.5;
            const hx = s.x + Math.cos(a) * r1;
            const hy = sy + Math.sin(a) * r1;
            if (i) ctx.lineTo(hx, hy);
            else ctx.moveTo(hx, hy);
            ctx.lineTo(s.x + Math.cos(a + Math.PI / 5) * r2, sy + Math.sin(a + Math.PI / 5) * r2);
          }
          ctx.closePath();
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        for (const d of debris) {
          const dy = d.y - camY;
          ctx.fillStyle = '#94a3b8';
          ctx.shadowColor = '#64748b';
          ctx.shadowBlur = 8;
          ctx.beginPath(); ctx.arc(d.x, dy, 12, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
        }

        // ninja
        const ny = ninjaY - camY;
        ctx.save();
        ctx.translate(ninjaX, ny);
        ctx.scale(facing, 1);
        if (onWall && Math.floor(elapsed * 10) % 2 === 0) {
          // slide spark
          ctx.fillStyle = '#fde047';
          ctx.beginPath(); ctx.arc(8, 10, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(-12, -16, 24, 32, 6) : ctx.rect(-12, -16, 24, 32);
        ctx.fill();
        ctx.stroke();
        // headband
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(-12, -14, 24, 6);
        ctx.beginPath();
        ctx.moveTo(-12, -11);
        ctx.lineTo(-22, -6 + Math.sin(elapsed * 12) * 3);
        ctx.lineTo(-12, -8);
        ctx.fill();
        // eyes
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(2, -6, 5, 3);
        ctx.fillRect(8, -6, 4, 3);
        ctx.restore();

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
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText(`H ${Math.floor(height / 10)}m · ★ ${starsGot}`, W / 2, 30);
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
        ctx.fillStyle = '#0f1428';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Height: ${Math.floor(height / 10)}`, 20, 30);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(ninjaX - 10, ninjaY - camY - 14, 20, 28);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('NINJA WALL', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Space / tap to jump · stick to walls · avoid debris · grab stars', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Fallen — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${Math.floor(height / 10)}m climbed · Space / Restart` : 'Press P or Pause to resume', W / 2, H / 2 + 26);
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
        if (down && action === 'jump') { if (!started) started = true; else jump(); }
      }
    };
  }
};
export default engine;
