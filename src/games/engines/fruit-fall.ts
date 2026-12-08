import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Fruit Fall — original GameVerse Studio catch-and-avoid arcade.
   Move the basket, catch fruit, dodge bombs. Speed ramps with score.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Item = {
  x: number; y: number; vy: number;
  kind: 'fruit' | 'bomb';
  hue: number; spin: number;
};

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let basketX = W / 2;
    let items: Item[] = [];
    let score = 0, best = bestScore.get('fruit-fall');
    let lives = 3, combo = 0, comboT = 0, wave = 1;
    let spawnT = 0.8, elapsed = 0;
    let paused = false, ended = false, started = false;
    let shake = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const BASKET_Y = H - 46;
    const BASKET_W = 86;

    const reset = () => {
      basketX = W / 2;
      items = [];
      score = 0; lives = 3; combo = 0; comboT = 0; wave = 1;
      spawnT = 0.8; elapsed = 0; shake = 0;
      particles = []; floats = [];
      hooks.onScore(0);
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 55 + (i % 4) * 35;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 150) particles.splice(0, particles.length - 150);
    };

    const spawn = () => {
      const isBomb = Math.random() < 0.18 + wave * 0.015;
      items.push({
        x: 40 + Math.random() * (W - 80),
        y: -30,
        vy: 90 + Math.random() * 50 + wave * 10,
        kind: isBomb ? 'bomb' : 'fruit',
        hue: (Math.random() * 360) | 0,
        spin: Math.random() * Math.PI * 2
      });
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown' && e.type !== 'keyup') return;
      const down = e.type === 'keydown';
      if (!down) return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === 'ArrowLeft' || e.key === 'a') basketX = Math.max(BASKET_W / 2, basketX - 46);
      if (e.key === 'ArrowRight' || e.key === 'd') basketX = Math.min(W - BASKET_W / 2, basketX + 46);
    };
    const onMove = (e: PointerEvent) => {
      if (ended || paused || !started) return;
      const rect = canvas.getBoundingClientRect();
      basketX = Math.max(
        BASKET_W / 2,
        Math.min(W - BASKET_W / 2, ((e.clientX - rect.left) * W) / (rect.width || rect.width))
      );
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      onMove(e);
    };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        wave = 1 + Math.floor(elapsed / 14);
        shake = Math.max(0, shake - dt * 16);
        if (comboT > 0) { comboT -= dt; if (comboT <= 0) combo = 0; }

        spawnT -= dt;
        if (spawnT <= 0) {
          spawn();
          if (wave > 3 && Math.random() < 0.35) spawn();
          spawnT = Math.max(0.4, 1.1 - wave * 0.07);
        }

        for (const it of items) {
          it.y += it.vy * dt;
          it.spin += dt * 3;
          // catch zone
          if (
            it.y > BASKET_Y - 18 &&
            it.y < BASKET_Y + 22 &&
            Math.abs(it.x - basketX) < BASKET_W / 2 + 8
          ) {
            it.y = H + 99; // consume
            if (it.kind === 'fruit') {
              combo++;
              comboT = 2.2;
              const pts = 10 + Math.min(40, combo * 4);
              score += pts;
              burst(it.x, BASKET_Y, `hsl(${it.hue} 80% 60%)`, 12);
              audio.beep(620 + Math.min(combo, 12) * 36, 0.06, 'triangle', 0.045);
              floats.push({ x: it.x, y: BASKET_Y - 30, text: `+${pts}`, life: 0.6, col: '#fde047' });
              hooks.onScore(score);
            } else {
              lives--;
              combo = 0;
              shake = 14;
              burst(it.x, BASKET_Y, '#f43f5e', 22);
              audio.chord([280, 200, 130], 0.18, 'sawtooth', 0.05);
              floats.push({ x: it.x, y: BASKET_Y - 30, text: 'BOOM', life: 0.8, col: '#f43f5e' });
              hooks.onScore(score);
              if (lives <= 0) {
                ended = true;
                if (score > best) { best = score; bestScore.submit('fruit-fall', score); }
                hooks.onEnd(score);
                break;
              }
            }
          }
          // miss fruit
          if (it.kind === 'fruit' && it.y > H + 30 && it.y < H + 60) {
            if (combo > 0) { combo = 0; }
          }
        }
        items = items.filter((it) => it.y < H + 40);
        score += Math.floor(dt * 2);
        hooks.onScore(score);

        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 36 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0a1628');
        bg.addColorStop(1, '#1a2a14');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        // ground
        ctx.fillStyle = 'rgba(34,197,94,.2)';
        ctx.fillRect(0, H - 24, W, 24);

        for (const it of items) {
          if (it.kind === 'fruit') {
            const col = `hsl(${it.hue} 75% 55%)`;
            ctx.save();
            ctx.translate(it.x, it.y);
            ctx.rotate(Math.sin(it.spin) * 0.4);
            ctx.fillStyle = col;
            ctx.shadowColor = col;
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.ellipse(0, 0, 16, 14, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = '#65a30d';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(0, -13);
            ctx.quadraticCurveTo(4, -22, 10, -20);
            ctx.stroke();
            ctx.restore();
          } else {
            ctx.fillStyle = '#334155';
            ctx.shadowColor = '#f43f5e';
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.arc(it.x, it.y, 15, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = '#f43f5e';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#f43f5e';
            ctx.font = 'bold 16px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('✕', it.x, it.y + 1);
          }
        }

        // basket
        const bg2 = ctx.createLinearGradient(basketX - BASKET_W / 2, BASKET_Y, basketX + BASKET_W / 2, BASKET_Y + 30);
        bg2.addColorStop(0, '#b45309');
        bg2.addColorStop(1, '#78350f');
        ctx.fillStyle = bg2;
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(basketX - BASKET_W / 2, BASKET_Y - 10);
        ctx.lineTo(basketX + BASKET_W / 2, BASKET_Y - 10);
        ctx.lineTo(basketX + BASKET_W / 2 - 12, BASKET_Y + 26);
        ctx.lineTo(basketX - BASKET_W / 2 + 12, BASKET_Y + 26);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.stroke();

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.6);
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
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`WAVE ${wave}`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = lives <= 1 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText('♥'.repeat(Math.max(0, lives)), W - 18, 32);
        if (combo > 1) {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#fde047';
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.fillText(`COMBO x${combo}`, 18, 54);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#1a2a14';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Lives: ${lives} Wave: ${wave}`, 20, 30);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(basketX - BASKET_W / 2, BASKET_Y, BASKET_W, 24);
        for (const it of items) {
          ctx.fillStyle = it.kind === 'bomb' ? '#334155' : `hsl(${it.hue} 75% 55%)`;
          ctx.beginPath(); ctx.arc(it.x, it.y, 14, 0, Math.PI * 2); ctx.fill();
        }
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('FRUIT FALL', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Move the basket · catch fruit · dodge the ✕ bombs', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Basket Dropped — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `Wave ${wave} · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', key);
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerdown', onDown);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (!started) { if (action === 'jump') started = true; return; }
        if (ended) { if (action === 'jump') reset(); return; }
        if (action === 'left') basketX = Math.max(BASKET_W / 2, basketX - 40);
        else if (action === 'right') basketX = Math.min(W - BASKET_W / 2, basketX + 40);
      }
    };
  }
};
export default engine;
