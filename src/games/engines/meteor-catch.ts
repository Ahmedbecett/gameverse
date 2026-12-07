import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Meteor Catch v2 — original GameVerse Studio arcade game.
   Catch golden stars for combo multipliers and dodge blazing meteors.
   Defensive canvas/fx checks preserve headless unit-test compatibility. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function' && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';
    let x = W / 2, score = 0, lives = 3, elapsed = 0, spawn = 0, combo = 0, shake = 0;
    let paused = false, ended = false, left = false, right = false;
    let best = bestScore.get('meteor-catch');
    let objects: { x: number; y: number; speed: number; meteor: boolean; rot: number }[] = [];
    let sparks: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    const bgStars = Array.from({ length: 48 }, (_, i) => ({
      x: ((i * 173) % (W - 20)) + 10,
      y: ((i * 97) % (H - 40)) + 10,
      r: 0.7 + (i % 3) * 0.55,
      p: i * 0.9
    }));

    const burst = (bx: number, by: number, col: string, count: number) => {
      if (!rich) return;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + (i % 3) * 0.2;
        const sp = 70 + (i % 4) * 35;
        sparks.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45, col });
      }
      if (sparks.length > 180) sparks.splice(0, sparks.length - 180);
    };

    const reset = () => {
      x = W / 2; score = 0; lives = 3; elapsed = 0; spawn = 0; combo = 0; shake = 0;
      paused = false; ended = false; left = false; right = false;
      objects = []; sparks = [];
      hooks.onScore(0);
    };
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      if (['ArrowLeft', 'a', 'A'].includes(e.key)) { left = down; e.preventDefault?.(); }
      if (['ArrowRight', 'd', 'D'].includes(e.key)) { right = down; e.preventDefault?.(); }
      if (down && (e.key === 'p' || e.key === 'P')) paused = !paused;
      if (down && ended && (e.key === ' ' || e.key === 'Enter')) reset();
    };
    const pointer = (e: PointerEvent) => {
      audio.unlock();
      if (e.type === 'pointerdown' && ended) { reset(); return; }
      if (e.type === 'pointermove' && e.buttons === 0) return;
      const rect = canvas.getBoundingClientRect();
      x = Math.max(25, Math.min(W - 25, ((e.clientX - rect.left) * W) / (rect.width || W)));
    };
    window.addEventListener('keydown', key); window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', pointer); canvas.addEventListener('pointermove', pointer);

    const loop = rafLoop((dt) => {
      if (!paused && !ended) {
        elapsed += dt; spawn -= dt; shake = Math.max(0, shake - dt * 16);
        x = Math.max(25, Math.min(W - 25, x + ((right ? 1 : 0) - (left ? 1 : 0)) * 410 * dt));
        if (spawn <= 0) {
          objects.push({
            x: 25 + Math.random() * (W - 50),
            y: -20,
            speed: 120 + Math.min(elapsed * 2.4, 145),
            meteor: Math.random() < 0.35,
            rot: elapsed * 2
          });
          spawn = Math.max(0.36, 0.84 - elapsed * 0.005);
        }
        for (const o of objects) {
          o.y += o.speed * dt;
          o.rot += dt * 3.2;
          if (o.y > H - 65 && o.y < H - 20 && Math.abs(o.x - x) < 35) {
            o.y = H + 50;
            if (o.meteor) {
              lives--; combo = 0; shake = 8;
              audio.beep(130, 0.18, 'sawtooth', 0.06, 55);
              burst(o.x, H - 44, '#fb7185', 16);
            } else {
              combo++;
              const pts = 10 + Math.min(40, (combo - 1) * 5);
              score += pts;
              if (score > best) { best = score; bestScore.submit('meteor-catch', score); }
              audio.beep(520 + Math.min(combo * 45, 360), 0.09, 'triangle', 0.045, 780);
              burst(o.x, H - 46, '#facc15', 12);
              hooks.onScore(score);
            }
          } else if (!o.meteor && o.y >= H + 10 && o.y < H + 30) {
            combo = 0;
          }
        }
        objects = objects.filter((o) => o.y < H + 30);
        for (const sp of sparks) { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 220 * dt; sp.life -= dt; }
        sparks = sparks.filter((sp) => sp.life > 0);
        if (lives <= 0) {
          ended = true;
          audio.chord([240, 180, 120], 0.24, 'sawtooth', 0.045);
          hooks.onEnd(score);
        }
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 55) * shake, Math.cos(elapsed * 43) * shake * 0.5);
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#050816');
        g.addColorStop(0.65, '#0b1433');
        g.addColorStop(1, '#16113a');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        for (const s of bgStars) {
          ctx.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(elapsed * 1.6 + s.p));
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        for (const o of objects) {
          if (o.meteor) {
            const tail = ctx.createLinearGradient(o.x, o.y - 38, o.x, o.y + 12);
            tail.addColorStop(0, 'rgba(251,113,133,0)');
            tail.addColorStop(1, 'rgba(249,115,22,0.75)');
            ctx.fillStyle = tail;
            ctx.beginPath();
            ctx.moveTo(o.x - 12, o.y); ctx.lineTo(o.x, o.y - 42); ctx.lineTo(o.x + 12, o.y); ctx.closePath();
            ctx.fill();
            ctx.shadowColor = '#f43f5e'; ctx.shadowBlur = 14;
            ctx.beginPath(); ctx.arc(o.x, o.y, 15, 0, Math.PI * 2);
            ctx.fillStyle = '#fb7185'; ctx.fill();
            ctx.beginPath(); ctx.arc(o.x - 4, o.y - 4, 6, 0, Math.PI * 2);
            ctx.fillStyle = '#fde047'; ctx.fill();
            ctx.shadowBlur = 0;
          } else {
            ctx.save();
            ctx.translate(o.x, o.y);
            ctx.rotate(o.rot);
            ctx.shadowColor = '#facc15'; ctx.shadowBlur = 16;
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            for (let i = 0; i < 10; i++) {
              const r = i % 2 === 0 ? 13 : 5.5;
              const a = (i * Math.PI) / 5 - Math.PI / 2;
              if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
              else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            }
            ctx.closePath(); ctx.fill();
            ctx.restore();
          }
        }

        for (const sp of sparks) {
          ctx.globalAlpha = Math.max(0, sp.life / 0.45);
          ctx.fillStyle = sp.col;
          ctx.beginPath(); ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 18;
        ctx.fillStyle = '#0ea5e9';
        ctx.beginPath();
        ctx.roundRect(x - 36, H - 52, 72, 18, 9);
        ctx.fill();
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(x - 24, H - 49, 48, 5);
        ctx.shadowBlur = 0;

        ctx.fillStyle = '#e2e8f0'; ctx.font = '700 18px system-ui, sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(`SCORE ${score}`, 20, 30);
        if (combo > 1) {
          ctx.fillStyle = '#fde047';
          ctx.fillText(`x${combo} COMBO`, 155, 30);
        }
        ctx.textAlign = 'center'; ctx.fillStyle = '#94a3b8'; ctx.font = '600 14px system-ui, sans-serif';
        ctx.fillText(`BEST ${best}`, W / 2, 28);
        ctx.textAlign = 'right'; ctx.font = '700 18px system-ui, sans-serif'; ctx.fillStyle = '#fb7185';
        ctx.fillText('♥ '.repeat(Math.max(0, lives)).trim() || '0', W - 20, 30);
        ctx.textAlign = 'right'; ctx.font = '500 11px system-ui, sans-serif'; ctx.fillStyle = 'rgba(148,163,184,0.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#080e24'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff'; ctx.font = '20px sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(`Stars: ${score}   Lives: ${lives}`, 20, 30);
        for (const o of objects) {
          ctx.beginPath(); ctx.arc(o.x, o.y, o.meteor ? 15 : 11, 0, Math.PI * 2);
          ctx.fillStyle = o.meteor ? '#fb7185' : '#facc15'; ctx.fill();
        }
        ctx.fillStyle = '#38bdf8'; ctx.fillRect(x - 30, H - 50, 60, 20);
      }

      if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 32px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(ended ? `Game Over — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8'; ctx.font = '16px system-ui, sans-serif';
        ctx.fillText(ended ? 'Tap or press Enter / Restart to play again' : 'Press P or Pause to resume', W / 2, H / 2 + 28);
      }
    });
    reset();
    return {
      restart: reset,
      stop() { loop.stop(); window.removeEventListener('keydown', key); window.removeEventListener('keyup', key); canvas.removeEventListener('pointerdown', pointer); canvas.removeEventListener('pointermove', pointer); },
      pause() { paused = !paused; },
      input(action, down) {
        if (action === 'left') left = down;
        if (action === 'right') right = down;
      }
    };
  }
};
export default engine;
