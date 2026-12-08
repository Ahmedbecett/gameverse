import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Star Caster — original GameVerse Studio fishing-in-space.
   Charge and cast to hook drifting stars; watch the tension meter.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Star = { x: number; y: number; vx: number; vy: number; size: number; val: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    const boat = { x: W / 2, y: H - 50 };
    let hook = { x: boat.x, y: boat.y, vx: 0, vy: 0, out: false, length: 0 };
    let stars: Star[] = [];
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let score = 0, best = bestScore.get('star-caster');
    let casts = 0, tension = 0, reeling = false, hooked: Star | null = null;
    let charge = 0, charging = false;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0;
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const reset = () => {
      boat.x = W / 2; boat.y = H - 50;
      hook = { x: boat.x, y: boat.y, vx: 0, vy: 0, out: false, length: 0 };
      stars = [];
      score = 0; casts = 0; tension = 0; reeling = false; hooked = null;
      charge = 0; charging = false;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0;
      particles = []; floats = [];
      for (let i = 0; i < 8; i++) spawnStar();
      hooks.onScore(0);
    };

    const spawnStar = () => {
      const size = 8 + Math.random() * 12;
      stars.push({
        x: Math.random() < 0.5 ? -20 : W + 20,
        y: 60 + Math.random() * (H - 160),
        vx: (Math.random() < 0.5 ? 1 : -1) * (20 + Math.random() * 40),
        vy: (Math.random() - 0.5) * 20,
        size,
        val: Math.round(size * 4)
      });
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

    const cast = (power: number) => {
      if (hook.out || ended || paused || !started) return;
      casts++;
      hook.out = true;
      hook.x = boat.x;
      hook.y = boat.y;
      hook.vx = 0;
      hook.vy = -180 - power * 4;
      hook.length = 0;
      reeling = false;
      hooked = null;
      tension = 0;
      audio.beep(400, 0.08, 'triangle', 0.04, 700);
      if (casts >= 12 && !hooked && score < 500) {
        // soft pressure: still playable; end only at 15 casts without end
      }
      hooks.onScore(score);
    };

    const endRun = () => {
      ended = true;
      if (score > best) { best = score; bestScore.submit('star-caster', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      const k = e.key;
      if (down) {
        if (ended) { if (k === ' ' || k === 'Enter') reset(); return; }
        if (!started) { if (k === ' ' || k === 'Enter') { started = true; return; } }
        if (k === 'p' || k === 'P') { paused = !paused; return; }
        if (k === ' ') {
          if (!hook.out && !charging) { charging = true; charge = 0; }
          e.preventDefault?.();
        }
        if (k === 'ArrowLeft' || k === 'a') boat.x = Math.max(40, boat.x - 40);
        if (k === 'ArrowRight' || k === 'd') boat.x = Math.min(W - 40, boat.x + 40);
      } else if (k === ' ') {
        if (charging) {
          charging = false;
          cast(Math.min(1, charge));
        }
      }
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      const rect = canvas.getBoundingClientRect();
      boat.x = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      if (!hook.out) {
        charging = true;
        charge = 0;
        // quick tap → medium cast on pointerup
      }
    };
    const onUp = () => {
      if (charging && !hook.out) {
        charging = false;
        cast(Math.max(0.3, charge));
      }
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (charging && !hook.out) {
          charge = Math.min(1, charge + dt * 1.4);
        }

        for (const s of stars) {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          if (s.x < -30) s.x = W + 30;
          if (s.x > W + 30) s.x = -30;
          if (s.y < 50) s.vy = Math.abs(s.vy);
          if (s.y > H - 80) s.vy = -Math.abs(s.vy);
        }

        if (hook.out) {
          if (!reeling) {
            // fly out
            hook.x += hook.vx * dt;
            hook.y += hook.vy * dt;
            hook.vy += 200 * dt;
            hook.length = Math.hypot(hook.x - boat.x, hook.y - boat.y);
            // catch check
            for (const s of stars) {
              if (Math.hypot(s.x - hook.x, s.y - hook.y) < s.size + 12) {
                hooked = s;
                reeling = true;
                tension = 0.3;
                audio.beep(700, 0.07, 'triangle', 0.05);
                break;
              }
            }
            // hit bottom or too far → retract empty
            if (hook.y > H - 40 || hook.length > 500 || hook.y < 40) {
              reeling = true; // empty reel back
            }
          } else {
            // reel toward boat
            const ang = Math.atan2(boat.y - hook.y, boat.x - hook.x);
            const sp = hooked ? 160 : 340;
            hook.x += Math.cos(ang) * sp * dt;
            hook.y += Math.sin(ang) * sp * dt;
            if (hooked) {
              hooked.x = hook.x;
              hooked.y = hook.y;
              tension = Math.min(1, tension + dt * 0.25 + Math.abs(Math.sin(elapsed * 6)) * 0.1);
              // tension breaks if too high randomly
              if (tension >= 1) {
                burst(hook.x, hook.y, '#f43f5e', 14);
                audio.beep(160, 0.12, 'sawtooth', 0.05);
                floats.push({ x: hook.x, y: hook.y, text: 'SNAP!', life: 0.7, col: '#f43f5e' });
                // star escapes
                if (hooked) {
                  const idx = stars.indexOf(hooked);
                  if (idx >= 0) stars.splice(idx, 1);
                  spawnStar();
                }
                hooked = null;
                tension = 0;
                hook.out = false;
                reeling = false;
                hooks.onScore(score);
                return;
              }
            }
            if (Math.hypot(hook.x - boat.x, hook.y - boat.y) < 24) {
              if (hooked) {
                score += hooked.val;
                burst(hooked.x, hooked.y, '#fde047', 18);
                audio.chord([659, 784, 988], 0.1, 'triangle', 0.05);
                floats.push({ x: boat.x, y: boat.y - 40, text: `+${hooked.val}`, life: 0.8, col: '#fde047' });
                const idx = stars.indexOf(hooked);
                if (idx >= 0) stars.splice(idx, 1);
                spawnStar();
                hooked = null;
                if (score >= 1000) {
                  endRun();
                  return;
                }
              }
              hook.out = false;
              reeling = false;
              tension = 0;
              hooks.onScore(score);
            }
          }
        }

        // spawn pressure
        if (stars.length < 6 && Math.random() < dt) spawnStar();
        // end by cast budget
        if (casts >= 15 && !hook.out) {
          endRun();
          return;
        }

        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 32 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#020617');
        bg.addColorStop(0.6, '#1e1b4b');
        bg.addColorStop(1, '#312e81');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        // stars sky
        ctx.fillStyle = 'rgba(226,232,240,.75)';
        for (let i = 0; i < 60; i++) {
          ctx.fillRect((i * 89) % W, (i * 41) % (H * 0.5), 1.5, 1.5);
        }
        // nebula
        ctx.fillStyle = 'rgba(168,85,247,.2)';
        ctx.beginPath();
        ctx.ellipse(W * 0.3, H * 0.3, 140, 60, 0.4, 0, Math.PI * 2);
        ctx.fill();

        // water line
        ctx.fillStyle = '#0c4a6e';
        ctx.fillRect(0, H - 60, W, 60);
        ctx.strokeStyle = 'rgba(125,211,252,.4)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 16) {
          const y = H - 60 + Math.sin(x * 0.05 + elapsed * 2) * 4;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        for (const s of stars) {
          ctx.fillStyle = '#fde047';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          for (let i = 0; i < 5; i++) {
            const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
            const r1 = s.size;
            const r2 = s.size * 0.45;
            const hx = s.x + Math.cos(a) * r1;
            const hy = s.y + Math.sin(a) * r1;
            if (i === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
            ctx.lineTo(s.x + Math.cos(a + Math.PI / 5) * r2, s.y + Math.sin(a + Math.PI / 5) * r2);
          }
          ctx.closePath();
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        // line + hook
        if (hook.out || charging) {
          const hx = hook.out ? hook.x : boat.x;
          const hy = hook.out ? hook.y : boat.y - 20;
          ctx.strokeStyle = 'rgba(226,232,240,.85)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(boat.x, boat.y - 16);
          ctx.quadraticCurveTo((boat.x + hx) / 2 + 10, (boat.y + hy) / 2, hx, hy);
          ctx.stroke();
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.arc(hx, hy, 7, 0, Math.PI * 2);
          ctx.fill();
        }

        // boat
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.moveTo(boat.x - 34, boat.y - 8);
        ctx.lineTo(boat.x + 34, boat.y - 8);
        ctx.lineTo(boat.x + 24, boat.y + 16);
        ctx.lineTo(boat.x - 24, boat.y + 16);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#78350f';
        ctx.fillRect(boat.x - 2, boat.y - 36, 4, 28);
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.moveTo(boat.x + 2, boat.y - 36);
        ctx.lineTo(boat.x + 22, boat.y - 14);
        ctx.lineTo(boat.x + 2, boat.y - 14);
        ctx.closePath();
        ctx.fill();

        // charge bar
        if (charging && !hook.out) {
          ctx.fillStyle = 'rgba(148,163,184,.4)';
          ctx.fillRect(boat.x - 40, boat.y - 56, 80, 8);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(boat.x - 40, boat.y - 56, 80 * charge, 8);
        }

        // tension meter
        if (hooked) {
          ctx.fillStyle = 'rgba(15,23,42,.7)';
          ctx.fillRect(W / 2 - 70, 44, 140, 14);
          ctx.fillStyle = tension > 0.7 ? '#f43f5e' : tension > 0.4 ? '#f59e0b' : '#22c55e';
          ctx.fillRect(W / 2 - 70, 44, 140 * tension, 14);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '700 11px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';
          ctx.fillText('TENSION', W / 2, 72);
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.8);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 17px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(f.text, f.x, f.y);
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}/1000`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`CASTS ${casts}/15`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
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
        ctx.fillText(`Score: ${score} Casts: ${casts}`, 20, 30);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(boat.x - 30, boat.y - 8, 60, 20);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('STAR CASTER', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Hold space / press to charge · release to cast · reel before tension snaps', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.75)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Voyage End — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${casts} casts · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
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
        canvas.removeEventListener('pointerup', onUp);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (!started) { if (action === 'jump') started = true; return; }
        if (ended) { if (action === 'jump') reset(); return; }
        if (action === 'left') boat.x = Math.max(40, boat.x - 36);
        else if (action === 'right') boat.x = Math.min(W - 40, boat.x + 36);
        else if (action === 'jump') {
          if (!hook.out) cast(0.7);
        }
      }
    };
  }
};
export default engine;
