import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Cookie Click — original GameVerse Studio idle/clicker.
   Bake cookies, buy producers, prestige at 1M, combo bursts, offline-style pacing.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Producer = { name: string; base: number; cost: number; count: number; cps: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let cookies = 0, total = 0, score = 0, best = bestScore.get('cookie-click');
    let clicks = 0, combo = 0, comboT = 0, prestige = 0;
    let producers: Producer[] = [
      { name: 'Cursor', base: 15, cost: 15, count: 0, cps: 0.1 },
      { name: 'Oven', base: 100, cost: 100, count: 0, cps: 1 },
      { name: 'Bakery', base: 1100, cost: 1100, count: 0, cps: 8 },
      { name: 'Factory', base: 12000, cost: 12000, count: 0, cps: 40 },
      { name: 'Portal', base: 130000, cost: 130000, count: 0, cps: 200 }
    ];
    let paused = false, ended = false, started = false;
    let elapsed = 0, floatT = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string; text?: string }[] = [];

    const COOKIE_R = 64;
    const CX = 180, CY = H / 2 + 10;

    const mult = () => 1 + prestige * 0.25;
    const cps = () => producers.reduce((s, p) => s + p.count * p.cps, 0) * mult();

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 30;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 160) particles.splice(0, particles.length - 160);
    };

    const reset = () => {
      cookies = 0; total = 0; score = 0; clicks = 0; combo = 0; comboT = 0; prestige = 0;
      producers = producers.map((p) => ({ ...p, count: 0, cost: p.base }));
      paused = false; ended = false; started = false;
      elapsed = 0; floatT = 0; particles = [];
      hooks.onScore(0);
    };

    const doClick = (x: number, y: number) => {
      if (paused || ended) return;
      audio.unlock();
      comboT = 1.5;
      combo = Math.min(20, combo + 1);
      const gain = (1 + prestige * 0.5) * (1 + combo * 0.1);
      cookies += gain;
      total += gain;
      clicks++;
      score = Math.floor(total);
      audio.beep(500 + Math.min(combo, 15) * 30, 0.04, 'triangle', 0.035, 700);
      particles.push({
        x, y, vx: (Math.random() - 0.5) * 40, vy: -60,
        life: 0.7, col: '#fde047', text: `+${gain.toFixed(combo > 3 ? 1 : 0)}`
      });
      if (x) burst(x, y, '#fb923c', 6);
      hooks.onScore(score);
      if (total >= 1e6 && !ended) {
        // prestige available — auto prestige milestone
        prestige++;
        cookies = 0;
        producers = producers.map((p) => ({ ...p, count: 0, cost: p.base }));
        audio.chord([523, 659, 784, 1047], 0.18, 'triangle', 0.05);
        particles.push({ x: CX, y: CY - 100, vx: 0, vy: -20, life: 1.5, col: '#a855f7', text: `PRESTIGE ${prestige}!` });
        total = 0;
        hooks.onScore(score);
        if (score > best) { best = score; bestScore.submit('cookie-click', score); }
      }
      if (score > best) best = score;
    };

    const buy = (i: number) => {
      if (paused || ended) return;
      const p = producers[i];
      if (cookies >= p.cost) {
        cookies -= p.cost;
        p.count++;
        p.cost = Math.ceil(p.base * Math.pow(1.15, p.count));
        audio.beep(660, 0.08, 'sine', 0.04, 880);
        burst(420, 140 + i * 56, '#22d3ee', 8);
        hooks.onScore(score);
      } else {
        audio.beep(180, 0.06, 'square', 0.03);
      }
    };

    const onPointer = (e: PointerEvent) => {
      if (e.type !== 'pointerdown') return;
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || W);
      const py = ((e.clientY - rect.top) * H) / (rect.height || H);
      // cookie?
      if (Math.hypot(px - CX, py - CY) < COOKIE_R + 10) {
        doClick(px, py);
        return;
      }
      // shop buttons
      if (px > 380 && px < W - 20) {
        for (let i = 0; i < producers.length; i++) {
          const by = 120 + i * 56;
          if (py > by && py < by + 48) { buy(i); return; }
        }
      }
    };
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === ' ' || e.key === 'Enter') { doClick(CX, CY - COOKIE_R); e.preventDefault?.(); }
      const n = Number(e.key);
      if (n >= 1 && n <= 5) buy(n - 1);
    };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', onPointer);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        if (comboT > 0) { comboT -= dt; if (comboT <= 0) combo = 0; }
        const rate = cps();
        if (rate > 0) {
          cookies += rate * dt;
          total += rate * dt;
          score = Math.floor(total);
          floatT -= dt;
          if (floatT <= 0) {
            floatT = 0.5;
            particles.push({
              x: CX + (Math.random() - 0.5) * 60,
              y: CY - COOKIE_R,
              vx: 0, vy: -40, life: 0.9, col: '#34d399',
              text: `+${(rate * 0.5).toFixed(1)}`
            });
          }
        }
        for (const p of particles) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
        }
        particles = particles.filter((p) => p.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#1a1008');
        bg.addColorStop(1, '#0f1428');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // big cookie
        const pulse = 1 + Math.sin(elapsed * 3) * 0.02;
        const g = ctx.createRadialGradient(CX - 16, CY - 16, 8, CX, CY, COOKIE_R * pulse);
        g.addColorStop(0, '#fbbf24');
        g.addColorStop(0.5, '#f59e0b');
        g.addColorStop(1, '#b45309');
        ctx.fillStyle = g;
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 30;
        ctx.beginPath(); ctx.arc(CX, CY, COOKIE_R * pulse, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        // chips
        ctx.fillStyle = '#3b1f0a';
        const chips = [[-20, -12], [14, -18], [22, 10], [-8, 22], [-28, 8], [4, 0], [-14, -28], [28, -6]];
        for (const [ox, oy] of chips) {
          ctx.beginPath(); ctx.arc(CX + ox, CY + oy, 6, 0, Math.PI * 2); ctx.fill();
        }

        // shop panel
        ctx.fillStyle = 'rgba(15,23,42,.92)';
        ctx.fillRect(370, 90, W - 390, producers.length * 56 + 40);
        ctx.strokeStyle = 'rgba(148,163,184,.3)';
        ctx.strokeRect(370, 90, W - 390, producers.length * 56 + 40);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('PRODUCERS', 390, 114);

        producers.forEach((p, i) => {
          const by = 120 + i * 56;
          const afford = cookies >= p.cost;
          ctx.fillStyle = afford ? 'rgba(34,211,238,.15)' : 'rgba(148,163,184,.1)';
          ctx.strokeStyle = afford ? '#22d3ee' : 'rgba(148,163,184,.35)';
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(390, by, W - 430, 48, 8) : ctx.rect(390, by, W - 430, 48);
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = afford ? '#e2e8f0' : '#64748b';
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.fillText(`${p.name} ×${p.count}`, 404, by + 22);
          ctx.font = '12px system-ui, sans-serif';
          ctx.fillStyle = afford ? '#fde047' : '#64748b';
          ctx.fillText(`$${Math.ceil(p.cost).toLocaleString()} · ${p.cps * mult()}/s each`, 404, by + 38);
        });

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
          if (p.text) {
            ctx.fillStyle = p.col;
            ctx.font = 'bold 16px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(p.text, p.x, p.y);
          } else {
            ctx.fillStyle = p.col;
            ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.globalAlpha = 1;

        // stats
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 26px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.floor(cookies).toLocaleString()} cookies`, CX, 50);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 14px system-ui, sans-serif';
        ctx.fillText(`${cps().toFixed(1)}/s · clicks ${clicks} · prestige ×${mult().toFixed(2)}`, CX, 74);
        if (combo > 1) {
          ctx.fillStyle = '#fb923c';
          ctx.font = '700 15px system-ui, sans-serif';
          ctx.fillText(`COMBO x${combo}`, CX, 98);
        }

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
        ctx.fillText(`Cookies: ${Math.floor(cookies)} CPS: ${cps().toFixed(1)}`, 20, 30);
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath(); ctx.arc(CX, CY, COOKIE_R, 0, Math.PI * 2); ctx.fill();
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('COOKIE CLICK', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Click the cookie / Space · buy producers with 1-5 · prestige at 1M', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Run Over — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Space / Restart to bake again' : 'Press P or Pause to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', key);
        canvas.removeEventListener('pointerdown', onPointer);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (down && action === 'jump') { if (!started) started = true; else doClick(CX, CY); }
      }
    };
  }
};
export default engine;
