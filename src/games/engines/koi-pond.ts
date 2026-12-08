import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Koi Pond — original GameVerse Studio calm catch-and-pond builder.
   Guide koi to food, unlock pond tiles, keep the water clear.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Koi = { x: number; y: number; ang: number; spd: number; size: number; hue: number; grow: number };
type Food = { x: number; y: number; life: number };
type Ripple = { x: number; y: number; r: number; life: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let koi: Koi[] = [];
    let foods: Food[] = [];
    let ripples: Ripple[] = [];
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let score = 0, best = bestScore.get('koi-pond');
    let fed = 0, target = 30, timeLeft = 75, combo = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, foodCool = 1;
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];
    const keys = new Set<string>();
    const HUES = [0, 28, 350, 45];

    const reset = () => {
      koi = [];
      for (let i = 0; i < 5; i++) {
        koi.push({
          x: W / 2 + (Math.random() - 0.5) * 200,
          y: H / 2 + (Math.random() - 0.5) * 160,
          ang: Math.random() * Math.PI * 2,
          spd: 40 + Math.random() * 30,
          size: 14 + Math.random() * 8,
          hue: HUES[i % HUES.length],
          grow: 0
        });
      }
      foods = []; ripples = [];
      score = 0; fed = 0; target = 30; timeLeft = 75; combo = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; foodCool = 1;
      particles = []; floats = []; keys.clear();
      hooks.onScore(0);
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 40 + (i % 4) * 25;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 140) particles.splice(0, particles.length - 140);
    };

    const dropFood = (x: number, y: number) => {
      if (foods.length >= 8 || ended || paused || !started) return;
      foods.push({ x, y, life: 6 });
      ripples.push({ x, y, r: 4, life: 1 });
      audio.beep(520, 0.05, 'sine', 0.035);
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      keys.add(e.key);
      if (e.key === ' ') {
        // drop food at cursor proxy (center-ish wander)
        dropFood(
          Math.max(40, Math.min(W - 40, W / 2 + (Math.random() - 0.5) * 300)),
          Math.max(60, Math.min(H - 40, H / 2 + (Math.random() - 0.5) * 200))
        );
        e.preventDefault?.();
      }
    };
    const keyUp = (e: KeyboardEvent) => keys.delete(e.key);
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      const rect = canvas.getBoundingClientRect();
      dropFood(
        ((e.clientX - rect.left) * W) / (rect.width || rect.width),
        ((e.clientY - rect.top) * H) / (rect.height || rect.height)
      );
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', keyUp);
    canvas.addEventListener('pointerdown', onDown);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        timeLeft -= dt;
        if (timeLeft <= 0) {
          timeLeft = 0;
          ended = true;
          score += koi.length * 50;
          if (score > best) { best = score; bestScore.submit('koi-pond', score); }
          hooks.onScore(score);
          hooks.onEnd(score);
          return;
        }

        foodCool -= dt;
        if (foodCool <= 0 && foods.length < 4 && Math.random() < 0.4) {
          foodCool = 3;
          dropFood(60 + Math.random() * (W - 120), 70 + Math.random() * (H - 120));
        }

        // steer koi with keys (all move as school slightly)
        let steerX = 0, steerY = 0;
        if (keys.has('ArrowLeft') || keys.has('a')) steerX -= 1;
        if (keys.has('ArrowRight') || keys.has('d')) steerX += 1;
        if (keys.has('ArrowUp') || keys.has('w')) steerY -= 1;
        if (keys.has('ArrowDown') || keys.has('s')) steerY += 1;

        for (const k of koi) {
          // seek nearest food
          let targetF: Food | null = null;
          let bestD = 1e9;
          for (const f of foods) {
            const d = Math.hypot(f.x - k.x, f.y - k.y);
            if (d < bestD) { bestD = d; targetF = f; }
          }
          if (targetF && bestD < 260) {
            const want = Math.atan2(targetF.y - k.y, targetF.x - k.x);
            // smooth turn
            let diff = want - k.ang;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            k.ang += diff * Math.min(1, dt * 4);
            k.spd = Math.min(120, k.spd + 80 * dt);
          } else {
            k.ang += Math.sin(elapsed * 1.3 + k.x * 0.01) * 0.6 * dt;
            k.spd += (55 - k.spd) * dt;
          }
          // school steer
          if (steerX || steerY) {
            const want = Math.atan2(steerY, steerX);
            let diff = want - k.ang;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            k.ang += diff * Math.min(1, dt * 3);
          }

          k.x += Math.cos(k.ang) * k.spd * dt;
          k.y += Math.sin(k.ang) * k.spd * dt;
          // bounds
          if (k.x < 40) { k.x = 40; k.ang = Math.PI - k.ang; }
          if (k.x > W - 40) { k.x = W - 40; k.ang = Math.PI - k.ang; }
          if (k.y < 60) { k.y = 60; k.ang = -k.ang; }
          if (k.y > H - 40) { k.y = H - 40; k.ang = -k.ang; }

          // eat
          for (let i = foods.length - 1; i >= 0; i--) {
            const f = foods[i];
            if (Math.hypot(f.x - k.x, f.y - k.y) < k.size + 8) {
              foods.splice(i, 1);
              fed++;
              combo++;
              const pts = 10 + Math.min(40, combo * 2);
              score += pts;
              k.grow = Math.min(12, k.grow + 1.5);
              k.size = Math.min(28, k.size + 0.3);
              burst(f.x, f.y, `hsl(${k.hue} 80% 60%)`, 10);
              audio.beep(700 + combo * 20, 0.05, 'triangle', 0.04);
              floats.push({ x: f.x, y: f.y, text: `+${pts}`, life: 0.5, col: '#fde047' });
              ripples.push({ x: f.x, y: f.y, r: 6, life: 0.8 });
              hooks.onScore(score);
              if (fed >= target) {
                score += 400;
                ended = true;
                audio.chord([523, 659, 784, 1047], 0.18, 'triangle', 0.05);
                if (score > best) { best = score; bestScore.submit('koi-pond', score); }
                hooks.onScore(score);
                hooks.onEnd(score);
                return;
              }
            }
          }
          k.grow = Math.max(0, k.grow - dt);
        }

        // combo decay
        if (foods.length === 0) combo = Math.max(0, combo - dt * 2);

        for (const f of foods) f.life -= dt;
        foods = foods.filter((f) => f.life > 0);
        for (const r of ripples) {
          r.r += 40 * dt;
          r.life -= dt;
        }
        ripples = ripples.filter((r) => r.life > 0);

        score += Math.floor(dt * 3);
        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 28 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        // water
        const wg = ctx.createLinearGradient(0, 0, 0, H);
        wg.addColorStop(0, '#0c4a6e');
        wg.addColorStop(0.5, '#075985');
        wg.addColorStop(1, '#0e7490');
        ctx.fillStyle = wg;
        ctx.fillRect(0, 0, W, H);
        // caustics
        ctx.strokeStyle = 'rgba(165,243,252,.18)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          for (let x = 0; x <= W; x += 24) {
            const y = 40 + i * 70 + Math.sin(x * 0.04 + elapsed * 1.5 + i) * 10;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        // lily pads
        ctx.fillStyle = 'rgba(34,197,94,.45)';
        for (let i = 0; i < 4; i++) {
          const lx = 80 + ((i * 173) % (W - 160));
          const ly = 80 + ((i * 97) % (H - 140));
          ctx.beginPath();
          ctx.ellipse(lx, ly, 36, 24, 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(22,101,52,.5)';
          ctx.beginPath();
          ctx.moveTo(lx, ly);
          ctx.lineTo(lx + 30, ly - 8);
          ctx.lineTo(lx + 28, ly + 6);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = 'rgba(34,197,94,.45)';
        }

        for (const r of ripples) {
          ctx.globalAlpha = Math.max(0, r.life);
          ctx.strokeStyle = 'rgba(226,232,240,.7)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        for (const f of foods) {
          const pulse = 1 + Math.sin(elapsed * 6 + f.x) * 0.15;
          ctx.fillStyle = f.life < 2 && Math.floor(elapsed * 6) % 2 === 0 ? '#94a3b8' : '#f59e0b';
          ctx.shadowColor = '#f59e0b';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(f.x, f.y, 7 * pulse, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        for (const k of koi) {
          ctx.save();
          ctx.translate(k.x, k.y);
          ctx.rotate(k.ang);
          const col = `hsl(${k.hue} 75% 55%)`;
          // tail wag
          const wag = Math.sin(elapsed * 8 + k.x) * 0.4;
          ctx.fillStyle = col;
          ctx.shadowColor = col;
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.ellipse(0, 0, k.size, k.size * 0.5, 0, 0, Math.PI * 2);
          ctx.fill();
          // tail
          ctx.beginPath();
          ctx.moveTo(-k.size * 0.7, 0);
          ctx.lineTo(-k.size * 1.4, -k.size * 0.45 + wag * 10);
          ctx.lineTo(-k.size * 1.4, k.size * 0.45 + wag * 10);
          ctx.closePath();
          ctx.fill();
          ctx.shadowBlur = 0;
          // pattern
          ctx.fillStyle = 'rgba(255,255,255,.55)';
          ctx.beginPath();
          ctx.ellipse(k.size * 0.2, -k.size * 0.15, k.size * 0.28, k.size * 0.18, 0.4, 0, Math.PI * 2);
          ctx.fill();
          // eye
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(k.size * 0.55, -k.size * 0.12, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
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

        // HUD glass bar
        ctx.fillStyle = 'rgba(15,23,42,.55)';
        ctx.fillRect(0, 0, W, 44);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 16, 28);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde047';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.fillText(`FED ${fed}/${target} · COMBO ×${combo}`, W / 2, 28);
        ctx.textAlign = 'right';
        ctx.fillStyle = timeLeft < 15 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText(`${Math.ceil(timeLeft)}s`, W - 16, 28);

        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(226,232,240,.5)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#075985';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Fed: ${fed}/${target} Time: ${Math.ceil(timeLeft)}`, 20, 30);
        for (const k of koi) {
          ctx.beginPath(); ctx.arc(k.x, k.y, k.size, 0, Math.PI * 2); ctx.fill();
        }
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('KOI POND', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Click to drop food · koi seek it · WASD steers the school · feed 30 before time', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.75)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? (fed >= target ? `Pond Thriving — ${score}` : `Dusk Falls — ${score}`) : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${fed} fed · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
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
        if (action === 'left') { /* school steers via held keys */ }
        else if (action === 'jump') {
          dropFood(60 + Math.random() * (W - 120), 70 + Math.random() * (H - 120));
        }
      }
    };
  }
};
export default engine;
