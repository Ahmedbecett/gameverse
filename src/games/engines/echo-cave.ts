import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Echo Cave — original GameVerse Studio sonar explorer.
   Ping to reveal the dark cave, collect crystals, avoid sleeping guardians.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Crystal = { x: number; y: number; got: boolean };
type Guardian = { x: number; y: number; vx: number; vy: number; wake: number };
type Wall = { x: number; y: number; w: number; h: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let px = W / 2, py = H / 2;
    let crystals: Crystal[] = [];
    let guardians: Guardian[] = [];
    let walls: Wall[] = [];
    let pings: { x: number; y: number; r: number; life: number }[] = [];
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let score = 0, best = bestScore.get('echo-cave');
    let lives = 3, level = 1, got = 0, total = 6, energy = 100;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, invuln = 0, pingCool = 0;
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];
    const keys = new Set<string>();

    const build = (lv: number) => {
      walls = [];
      // border walls
      walls.push({ x: 0, y: 0, w: W, h: 24 });
      walls.push({ x: 0, y: H - 24, w: W, h: 24 });
      walls.push({ x: 0, y: 0, w: 24, h: H });
      walls.push({ x: W - 24, y: 0, w: 24, h: H });
      // inner pillars
      const n = 4 + lv;
      for (let i = 0; i < n; i++) {
        const w = 40 + Math.random() * 80;
        const h = 40 + Math.random() * 80;
        walls.push({
          x: 60 + Math.random() * (W - 120 - w),
          y: 60 + Math.random() * (H - 120 - h),
          w, h
        });
      }
      crystals = [];
      total = 5 + Math.min(5, lv);
      got = 0;
      for (let i = 0; i < total; i++) {
        let cx = 0, cy = 0, tries = 0;
        do {
          cx = 50 + Math.random() * (W - 100);
          cy = 50 + Math.random() * (H - 100);
          tries++;
        } while (tries < 40 && walls.some((w) => cx > w.x - 20 && cx < w.x + w.w + 20 && cy > w.y - 20 && cy < w.y + w.h + 20));
        crystals.push({ x: cx, y: cy, got: false });
      }
      guardians = [];
      const gN = 2 + Math.floor(lv / 2);
      for (let i = 0; i < gN; i++) {
        guardians.push({
          x: 80 + Math.random() * (W - 160),
          y: 80 + Math.random() * (H - 160),
          vx: (Math.random() - 0.5) * 80,
          vy: (Math.random() - 0.5) * 80,
          wake: 0
        });
      }
      px = W / 2; py = H / 2;
      energy = 100;
      pings = [];
    };

    const reset = () => {
      level = 1; score = 0; lives = 3;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; invuln = 0; pingCool = 0;
      particles = []; floats = []; keys.clear();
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

    const ping = () => {
      if (pingCool > 0 || energy < 8 || ended || paused || !started) return;
      pingCool = 0.45;
      energy -= 8;
      pings.push({ x: px, y: py, r: 10, life: 1 });
      audio.beep(880, 0.1, 'sine', 0.045, 440);
      // wake guardians near ping
      for (const g of guardians) {
        if (Math.hypot(g.x - px, g.y - py) < 220) g.wake = 4;
      }
      hooks.onScore(score);
    };

    const hurt = () => {
      if (invuln > 0) return;
      lives--;
      invuln = 1.2;
      shake = 12;
      burst(px, py, '#f43f5e', 18);
      audio.chord([300, 220, 150], 0.16, 'sawtooth', 0.05);
      if (lives <= 0) {
        ended = true;
        if (score > best) { best = score; bestScore.submit('echo-cave', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
      } else hooks.onScore(score);
    };

    const collidesWall = (x: number, y: number, r: number) =>
      walls.some((w) => x + r > w.x && x - r < w.x + w.w && y + r > w.y && y - r < w.y + w.h);

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      keys.add(e.key);
      if (e.key === ' ' || e.key === 'f') { ping(); e.preventDefault?.(); }
    };
    const keyUp = (e: KeyboardEvent) => keys.delete(e.key);
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      ping();
      const rect = canvas.getBoundingClientRect();
      const tx = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const ty = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      const ang = Math.atan2(ty - py, tx - px);
      const nx = px + Math.cos(ang) * 40;
      const ny = py + Math.sin(ang) * 40;
      if (!collidesWall(nx, py, 12)) px = nx;
      if (!collidesWall(px, ny, 12)) py = ny;
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', keyUp);
    canvas.addEventListener('pointerdown', onDown);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        invuln = Math.max(0, invuln - dt);
        pingCool = Math.max(0, pingCool - dt);
        energy = Math.min(100, energy + dt * 6);

        const speed = 200;
        let mx = 0, my = 0;
        if (keys.has('ArrowLeft') || keys.has('a')) mx -= 1;
        if (keys.has('ArrowRight') || keys.has('d')) mx += 1;
        if (keys.has('ArrowUp') || keys.has('w')) my -= 1;
        if (keys.has('ArrowDown') || keys.has('s')) my += 1;
        if (mx || my) {
          const len = Math.hypot(mx, my);
          const nx = px + (mx / len) * speed * dt;
          const ny = py + (my / len) * speed * dt;
          if (!collidesWall(nx, py, 12)) px = nx;
          if (!collidesWall(px, ny, 12)) py = ny;
        }

        for (const p of pings) {
          p.r += 280 * dt;
          p.life -= dt * 1.4;
        }
        pings = pings.filter((p) => p.life > 0);

        for (const c of crystals) {
          if (c.got) continue;
          if (Math.hypot(c.x - px, c.y - py) < 24) {
            c.got = true;
            got++;
            score += 80;
            energy = Math.min(100, energy + 15);
            burst(c.x, c.y, '#22d3ee', 14);
            audio.beep(980, 0.07, 'triangle', 0.05);
            floats.push({ x: c.x, y: c.y, text: '+80', life: 0.6, col: '#fde047' });
            hooks.onScore(score);
            if (got >= total) {
              score += 200;
              audio.chord([523, 659, 784], 0.14, 'triangle', 0.05);
              if (level >= 6) {
                ended = true;
                if (score > best) { best = score; bestScore.submit('echo-cave', score); }
                hooks.onScore(score);
                hooks.onEnd(score);
                return;
              }
              level++;
              build(level);
              hooks.onScore(score);
            }
          }
        }

        for (const g of guardians) {
          g.wake = Math.max(0, g.wake - dt);
          if (g.wake > 0) {
            const ang = Math.atan2(py - g.y, px - g.x);
            g.vx += Math.cos(ang) * 120 * dt;
            g.vy += Math.sin(ang) * 120 * dt;
            const sp = Math.hypot(g.vx, g.vy);
            if (sp > 130) {
              g.vx = (g.vx / sp) * 130;
              g.vy = (g.vy / sp) * 130;
            }
          } else {
            // drift
            g.vx *= 0.99;
            g.vy *= 0.99;
            if (Math.hypot(g.vx, g.vy) < 20) {
              g.vx = (Math.random() - 0.5) * 70;
              g.vy = (Math.random() - 0.5) * 70;
            }
          }
          const nx = g.x + g.vx * dt;
          const ny = g.y + g.vy * dt;
          if (collidesWall(nx, g.y, 16)) g.vx *= -1;
          else g.x = nx;
          if (collidesWall(g.x, ny, 16)) g.vy *= -1;
          else g.y = ny;
          g.x = Math.max(30, Math.min(W - 30, g.x));
          g.y = Math.max(30, Math.min(H - 30, g.y));

          if (Math.hypot(g.x - px, g.y - py) < 28) {
            hurt();
            if (ended) break;
          }
        }

        score += Math.floor(dt * 2);
        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 30 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        ctx.fillStyle = '#030308';
        ctx.fillRect(0, 0, W, H);

        // visibility: draw only near pings / player light
        const drawAll = (alpha: number) => {
          ctx.globalAlpha = alpha;
          // walls
          ctx.fillStyle = '#1e293b';
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 2;
          for (const w of walls) {
            ctx.fillRect(w.x, w.y, w.w, w.h);
            ctx.strokeRect(w.x + 1, w.y + 1, w.w - 2, w.h - 2);
          }
          // crystals
          for (const c of crystals) {
            if (c.got) continue;
            ctx.fillStyle = '#22d3ee';
            ctx.shadowColor = '#67e8f9';
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.moveTo(c.x, c.y - 12);
            ctx.lineTo(c.x + 9, c.y);
            ctx.lineTo(c.x, c.y + 12);
            ctx.lineTo(c.x - 9, c.y);
            ctx.closePath();
            ctx.fill();
            ctx.shadowBlur = 0;
          }
          // guardians
          for (const g of guardians) {
            ctx.fillStyle = g.wake > 0 ? '#f43f5e' : '#6d28d9';
            ctx.shadowColor = g.wake > 0 ? '#fb7185' : '#a855f7';
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.arc(g.x, g.y, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(g.x - 5, g.y - 3, 3, 0, Math.PI * 2);
            ctx.arc(g.x + 5, g.y - 3, 3, 0, Math.PI * 2);
            ctx.fill();
            if (g.wake > 0) {
              ctx.strokeStyle = '#f43f5e';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(g.x, g.y, 22, 0, Math.PI * 2);
              ctx.stroke();
            }
          }
          ctx.globalAlpha = 1;
        };

        // dark base with light pools
        drawAll(0.08);

        // player lantern
        const lightR = 90 + (pings.length ? 40 : 0);
        const lg = ctx.createRadialGradient(px, py, 10, px, py, lightR);
        lg.addColorStop(0, 'rgba(226,232,240,0.95)');
        lg.addColorStop(0.5, 'rgba(226,232,240,0.35)');
        lg.addColorStop(1, 'rgba(226,232,240,0)');
        // clip reveal: redraw content inside light via composite
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, lightR, 0, Math.PI * 2);
        ctx.clip();
        drawAll(1);
        ctx.restore();
        ctx.fillStyle = lg;
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.arc(px, py, lightR, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // ping rings
        for (const p of pings) {
          ctx.globalAlpha = Math.max(0, p.life * 0.7);
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.stroke();
          // reveal content along ring
          ctx.save();
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.clip();
          drawAll(Math.min(1, p.life * 1.5));
          ctx.restore();
        }
        ctx.globalAlpha = 1;

        // player
        ctx.fillStyle = '#f8fafc';
        ctx.shadowColor = '#e2e8f0';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(px, py, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fill();

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.7);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 15px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(f.text, f.x, f.y);
        }
        ctx.globalAlpha = 1;

        // HUD
        ctx.fillStyle = 'rgba(15,23,42,.75)';
        ctx.fillRect(0, 0, W, 44);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 16, 28);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.fillText(`CAVE ${level}/6 · ${got}/${total} CRYSTALS`, W / 2, 28);
        ctx.textAlign = 'right';
        ctx.fillStyle = lives <= 1 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText('♥'.repeat(Math.max(0, lives)), W - 110, 28);
        // energy
        ctx.fillStyle = 'rgba(148,163,184,.4)';
        ctx.fillRect(W - 100, 18, 80, 10);
        ctx.fillStyle = energy > 20 ? '#22d3ee' : '#f43f5e';
        ctx.fillRect(W - 100, 18, 80 * (energy / 100), 10);

        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#030308';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Cave: ${level} Crystals: ${got}/${total}`, 20, 30);
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath(); ctx.arc(px, py, 12, 0, Math.PI * 2); ctx.fill();
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.78)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('ECHO CAVE', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('WASD to creep · space/click to sonar ping (wakes guardians) · grab crystals', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.78)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Lost in Dark — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `Cave ${level} · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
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
        if (action === 'left') px = Math.max(30, px - 32);
        else if (action === 'right') px = Math.min(W - 30, px + 32);
        else if (action === 'jump') ping();
      }
    };
  }
};
export default engine;
