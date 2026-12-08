import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Coral Drift — original GameVerse Studio underwater glider.
   Steer a neon ray through coral arches, collect pearls, avoid jellyfish,
   and ride bubble currents for speed boosts. Defensive canvas/fx checks for headless tests. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Arch = { x: number; gapY: number; gap: number; scored: boolean };
type Pearl = { x: number; y: number; got: boolean };
type Jelly = { x: number; y: number; phase: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let y = H / 2, vy = 0, score = 0, best = bestScore.get('coral-drift');
    let elapsed = 0, spawnT = 0, pearlT = 1.2, jellyT = 2.5;
    let paused = false, ended = false, boost = 0, combo = 0, comboT = 0;
    let arches: Arch[] = [];
    let pearls: Pearl[] = [];
    let jellies: Jelly[] = [];
    let bubbles: { x: number; y: number; r: number; s: number }[] = [];
    let sparks: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const X = 180;
    const GRAV = 520;
    const FLAP = -330;

    for (let i = 0; i < 40; i++)
      bubbles.push({ x: Math.random() * W, y: Math.random() * H, r: 2 + Math.random() * 5, s: 12 + Math.random() * 30 });

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 30;
        sparks.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (sparks.length > 140) sparks.splice(0, sparks.length - 140);
    };

    const flap = () => {
      if (paused || ended) return;
      audio.unlock();
      vy = FLAP;
      audio.beep(440, 0.07, 'sine', 0.04, 660);
    };

    const reset = () => {
      y = H / 2; vy = 0; score = 0; elapsed = 0; spawnT = 0.8; pearlT = 1.5; jellyT = 2.5;
      paused = false; ended = false; boost = 0; combo = 0; comboT = 0;
      arches = []; pearls = []; jellies = []; sparks = [];
      hooks.onScore(0);
    };

    const die = () => {
      ended = true;
      audio.chord([320, 240, 150], 0.22, 'sawtooth', 0.05);
      burst(X, y, '#f43f5e', 24);
      if (score > best) { best = score; bestScore.submit('coral-drift', score); }
      hooks.onEnd(score);
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') { flap(); e.preventDefault?.(); }
    };
    const pointer = (e: PointerEvent) => {
      if (e.type === 'pointerdown' && ended) { reset(); return; }
      flap();
    };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', pointer);

    const loop = rafLoop((dt) => {
      if (!paused && !ended) {
        elapsed += dt;
        if (comboT > 0) { comboT -= dt; if (comboT <= 0) combo = 0; }
        if (boost > 0) boost -= dt;
        const speed = (boost > 0 ? 260 : 175) + Math.min(elapsed * 1.4, 110);

        vy += GRAV * dt;
        y += vy * dt;

        spawnT -= dt;
        if (spawnT <= 0) {
          const gap = 170 - Math.min(50, elapsed);
          const gapY = 80 + Math.random() * (H - 160 - gap);
          arches.push({ x: W + 40, gapY, gap, scored: false });
          spawnT = Math.max(1.0, 1.55 - elapsed * 0.005);
        }
        pearlT -= dt;
        if (pearlT <= 0) {
          pearls.push({ x: W + 30, y: 60 + Math.random() * (H - 120), got: false });
          pearlT = 1.3 + Math.random() * 1.2;
        }
        jellyT -= dt;
        if (jellyT <= 0 && elapsed > 8) {
          jellies.push({ x: W + 40, y: 70 + Math.random() * (H - 140), phase: Math.random() * 6 });
          jellyT = 2.2 + Math.random() * 1.8;
        }

        for (const a of arches) a.x -= speed * dt;
        for (const p of pearls) p.x -= speed * dt;
        for (const j of jellies) { j.x -= speed * 0.85 * dt; j.phase += dt * 3; }
        arches = arches.filter((a) => a.x > -80);
        pearls = pearls.filter((p) => p.x > -30);
        jellies = jellies.filter((j) => j.x > -50);

        for (const b of bubbles) {
          b.y -= b.s * dt;
          b.x -= speed * 0.2 * dt;
          if (b.y < -10) { b.y = H + 10; b.x = Math.random() * W; }
          if (b.x < -10) b.x = W + 10;
        }

        // collision: arches
        for (const a of arches) {
          if (!a.scored && a.x + 56 < X) {
            a.scored = true;
            combo++;
            comboT = 2.5;
            score += 12 + Math.min(40, combo * 3);
            audio.beep(540 + Math.min(combo, 12) * 25, 0.06, 'triangle', 0.04);
            hooks.onScore(score);
          }
          const inX = X + 20 > a.x && X - 20 < a.x + 56;
          if (inX && (y - 14 < a.gapY || y + 14 > a.gapY + a.gap)) {
            if (boost > 0) {
              // boost shields one hit
              boost = 0;
              a.x = -999;
              shakeHit();
              vy = -200;
            } else die();
          }
        }
        // pearls
        for (const p of pearls) {
          if (p.got) continue;
          const dx = p.x - X, dy = p.y - y;
          if (dx * dx + dy * dy < 30 * 30) {
            p.got = true;
            combo++;
            comboT = 2.5;
            score += 8 + Math.min(20, combo * 2);
            audio.beep(780 + Math.min(combo * 16, 200), 0.05, 'sine', 0.04);
            burst(p.x, p.y, '#fde047', 10);
            hooks.onScore(score);
          }
        }
        // jellies
        for (const j of jellies) {
          const jy = j.y + Math.sin(j.phase) * 18;
          const dx = j.x - X, dy = jy - y;
          if (dx * dx + dy * dy < 32 * 32) {
            if (boost > 0) {
              boost = 0;
              j.x = -999;
              shakeHit();
              vy = -240;
            } else die();
          }
        }
        // bubble current zones near top/bottom give brief boost
        if (y < 40 || y > H - 40) {
          if (boost <= 0 && Math.random() < 0.02) {
            boost = 1.2;
            audio.beep(600, 0.1, 'sine', 0.035, 900);
          }
        }
        // bounds
        if (y < 10) { y = 10; vy = Math.max(vy, 0); }
        if (y > H - 10) { y = H - 10; vy = Math.min(vy, 0); }

        score += Math.floor(speed * dt * 0.03);
        hooks.onScore(score);

        for (const sp of sparks) { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 160 * dt; sp.life -= dt; }
        sparks = sparks.filter((sp) => sp.life > 0);
      }

      function shakeHit() {
        audio.beep(200, 0.12, 'square', 0.05, 100);
        burst(X, y, '#22d3ee', 14);
      }

      if (rich) {
        ctx.save();
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#02121f');
        bg.addColorStop(0.5, '#04304a');
        bg.addColorStop(1, '#0a1a3d');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // light rays
        ctx.fillStyle = 'rgba(34,211,238,.05)';
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.moveTo(80 + i * 150, 0);
          ctx.lineTo(140 + i * 150, 0);
          ctx.lineTo(220 + i * 150, H);
          ctx.lineTo(60 + i * 150, H);
          ctx.closePath();
          ctx.fill();
        }

        for (const b of bubbles) {
          ctx.strokeStyle = 'rgba(148,163,184,.35)';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
        }

        // seafloor
        ctx.fillStyle = '#0c2a3d';
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 40) ctx.lineTo(x, H - 24 - Math.sin(x * 0.04) * 12);
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
        // coral
        ctx.fillStyle = 'rgba(244,63,94,.45)';
        for (let i = 0; i < 8; i++) {
          const cx = (i * 110 + 30) % W;
          ctx.beginPath();
          ctx.arc(cx, H - 30, 14, Math.PI, 0);
          ctx.fill();
        }

        for (const a of arches) {
          const g = ctx.createLinearGradient(a.x, 0, a.x + 56, 0);
          g.addColorStop(0, '#f43f5e');
          g.addColorStop(1, '#fb7185');
          ctx.fillStyle = g;
          ctx.shadowColor = '#f43f5e';
          ctx.shadowBlur = 12;
          ctx.fillRect(a.x, -10, 56, a.gapY + 10);
          ctx.fillRect(a.x, a.gapY + a.gap, 56, H - a.gapY - a.gap);
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#fda4af';
          ctx.fillRect(a.x, a.gapY - 8, 56, 8);
          ctx.fillRect(a.x, a.gapY + a.gap, 56, 8);
        }

        for (const p of pearls) {
          if (p.got) continue;
          ctx.fillStyle = '#fde047';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 12;
          ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(p.x - 2, p.y - 2, 2.5, 0, Math.PI * 2); ctx.fill();
        }

        for (const j of jellies) {
          const jy = j.y + Math.sin(j.phase) * 18;
          ctx.fillStyle = 'rgba(168,85,247,.75)';
          ctx.shadowColor = '#a855f7';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(j.x, jy, 16, Math.PI, 0);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = 'rgba(192,132,252,.7)';
          ctx.lineWidth = 2;
          for (let t = -2; t <= 2; t++) {
            ctx.beginPath();
            ctx.moveTo(j.x + t * 6, jy);
            ctx.quadraticCurveTo(j.x + t * 6 + Math.sin(j.phase + t) * 4, jy + 16, j.x + t * 6, jy + 28);
            ctx.stroke();
          }
        }

        // ray player
        ctx.save();
        ctx.translate(X, y);
        const tilt = Math.max(-0.5, Math.min(0.7, vy / 420));
        ctx.rotate(tilt);
        if (boost > 0) {
          ctx.strokeStyle = 'rgba(34,211,238,.85)';
          ctx.lineWidth = 2.5;
          ctx.shadowColor = '#22d3ee';
          ctx.shadowBlur = 16;
          ctx.beginPath(); ctx.ellipse(0, 0, 34, 22, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.shadowBlur = 0;
        }
        ctx.fillStyle = boost > 0 ? '#22d3ee' : '#818cf8';
        ctx.shadowColor = boost > 0 ? '#22d3ee' : '#818cf8';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(24, 0);
        ctx.quadraticCurveTo(0, -18, -22, -4);
        ctx.quadraticCurveTo(-8, 0, -22, 10);
        ctx.quadraticCurveTo(0, 16, 24, 0);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(10, -3, 3.5, 0, Math.PI * 2); ctx.fill();
        // tail flutter
        ctx.strokeStyle = '#c4b5fd';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-20, 2);
        ctx.quadraticCurveTo(-34, Math.sin(elapsed * 12) * 8, -42, 0);
        ctx.stroke();
        ctx.restore();

        for (const sp of sparks) {
          ctx.globalAlpha = Math.max(0, sp.life / 0.4);
          ctx.fillStyle = sp.col;
          ctx.beginPath(); ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 30);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText(`BEST ${best}`, W / 2, 28);
        if (combo > 1) {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#fde047';
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.fillText(`x${combo}`, 150, 30);
        }
        if (boost > 0) {
          ctx.textAlign = 'right';
          ctx.fillStyle = '#22d3ee';
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.fillText(`CURRENT ${boost.toFixed(1)}s`, W - 18, 30);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#042033';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score}`, 20, 30);
        ctx.fillStyle = '#818cf8';
        ctx.beginPath(); ctx.arc(X, y, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f43f5e';
        for (const a of arches) { ctx.fillRect(a.x, 0, 56, a.gapY); ctx.fillRect(a.x, a.gapY + a.gap, 56, H); }
      }

      if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(ended ? `Game Over — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Tap or press Space / Restart to dive again' : 'Press P or Pause to resume', W / 2, H / 2 + 26);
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
        if (down && action === 'jump') flap();
      }
    };
  }
};
export default engine;
