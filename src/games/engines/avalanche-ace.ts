import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Avalanche Ace — original GameVerse Studio ski-dodge runner.
   Carve down the slope, dodge rocks and trees, thread the gates for combo.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Hazard = { x: number; y: number; kind: 'rock' | 'tree' };
type Gate = { x: number; y: number; passed: boolean };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let skierX = W / 2;
    let hazards: Hazard[] = [];
    let gates: Gate[] = [];
    let score = 0, best = bestScore.get('avalanche-ace');
    let lives = 3, dist = 0, speed = 160, spawnT = 0.8;
    let combo = 0, gateStreak = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, invuln = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];
    const keys = new Set<string>();

    const reset = () => {
      skierX = W / 2;
      hazards = []; gates = [];
      score = 0; lives = 3; dist = 0; speed = 160; spawnT = 0.8;
      combo = 0; gateStreak = 0;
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

    const hurt = () => {
      if (invuln > 0) return;
      lives--;
      combo = 0;
      gateStreak = 0;
      invuln = 1.1;
      shake = 12;
      burst(skierX, H - 100, '#f43f5e', 18);
      audio.chord([300, 220, 150], 0.16, 'sawtooth', 0.05);
      if (lives <= 0) {
        ended = true;
        if (score > best) { best = score; bestScore.submit('avalanche-ace', score); }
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
      } else keys.delete(k);
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      const rect = canvas.getBoundingClientRect();
      skierX = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
    };
    const onMove = (e: PointerEvent) => {
      if (ended || paused || !started || e.buttons === 0) {
        // also follow hover on desktop for smoothness when started
      }
      if (ended || paused || !started) return;
      const rect = canvas.getBoundingClientRect();
      skierX = Math.max(30, Math.min(W - 30, ((e.clientX - rect.left) * W) / (rect.width || rect.width)));
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        invuln = Math.max(0, invuln - dt);
        speed = Math.min(420, 160 + dist * 0.035);
        dist += speed * dt;
        score += Math.floor(speed * dt * 0.4) + combo;

        if (keys.has('ArrowLeft') || keys.has('a')) skierX -= 320 * dt;
        if (keys.has('ArrowRight') || keys.has('d')) skierX += 320 * dt;
        skierX = Math.max(30, Math.min(W - 30, skierX));

        spawnT -= dt;
        if (spawnT <= 0) {
          const roll = Math.random();
          if (roll < 0.55) {
            hazards.push({
              x: 40 + Math.random() * (W - 80),
              y: -40,
              kind: Math.random() < 0.5 ? 'rock' : 'tree'
            });
          } else {
            const gapW = Math.max(110, 180 - dist * 0.015);
            const gapX = 50 + Math.random() * (W - 100 - gapW);
            gates.push({ x: gapX, y: -40, passed: false });
            gates[ gates.length - 1 ].x = gapX;
            // store width via kind-less object — use gapW on gate via closure field
            (gates[gates.length - 1] as Gate & { gapW?: number }).gapW = gapW;
          }
          spawnT = Math.max(0.55, 1.2 - dist * 0.0005);
        }

        for (const h of hazards) h.y += speed * dt;
        for (const g of gates) g.y += speed * dt;

        const sy = H - 90;
        // hazard collision
        for (const h of hazards) {
          if (Math.abs(h.x - skierX) < 24 && h.y > sy - 30 && h.y < sy + 20) {
            h.y = H + 999;
            hurt();
            if (ended) break;
          }
        }

        // gate pass
        for (const g of gates) {
          const gapW = (g as Gate & { gapW?: number }).gapW ?? 140;
          const mid = g.x + gapW / 2;
          if (!g.passed && g.y > sy - 10 && g.y < sy + 30) {
            // check once when crossing sy
          }
          if (!g.passed && Math.abs(g.y - sy) < 18) {
            g.passed = true;
            if (skierX > g.x && skierX < g.x + gapW) {
              gateStreak++;
              combo = gateStreak;
              const pts = 40 + gateStreak * 15;
              score += pts;
              floats.push({ x: skierX, y: sy - 40, text: `GATE +${pts}`, life: 0.7, col: '#22d3ee' });
              audio.beep(600 + gateStreak * 60, 0.07, 'triangle', 0.045);
              burst(skierX, sy, '#22d3ee', 10);
              hooks.onScore(score);
            } else {
              gateStreak = 0;
              combo = 0;
              audio.beep(200, 0.08, 'square', 0.035);
            }
          }
          void mid;
        }

        hazards = hazards.filter((h) => h.y < H + 60);
        gates = gates.filter((g) => g.y < H + 60);

        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 34 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        // snow slope
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#0ea5e9');
        sky.addColorStop(0.3, '#e0f2fe');
        sky.addColorStop(0.31, '#f8fafc');
        sky.addColorStop(1, '#e2e8f0');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // piste markers moving
        ctx.strokeStyle = 'rgba(148,163,184,.35)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 8; i++) {
          const y = ((i * 80 + (dist % 80)) % (H + 40)) - 20;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
        }
        // trees on sides
        ctx.fillStyle = '#166534';
        for (let i = 0; i < 6; i++) {
          const y = ((i * 120 + (dist * 0.7) % 120) % (H + 80)) - 40;
          ctx.beginPath();
          ctx.moveTo(20, y + 40);
          ctx.lineTo(40, y);
          ctx.lineTo(60, y + 40);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(W - 60, y + 40);
          ctx.lineTo(W - 40, y);
          ctx.lineTo(W - 20, y + 40);
          ctx.closePath();
          ctx.fill();
        }

        for (const h of hazards) {
          if (h.kind === 'rock') {
            ctx.fillStyle = '#64748b';
            ctx.shadowColor = '#94a3b8';
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.arc(h.x, h.y, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#475569';
            ctx.beginPath();
            ctx.arc(h.x - 4, h.y - 4, 6, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = '#166534';
            ctx.beginPath();
            ctx.moveTo(h.x, h.y - 26);
            ctx.lineTo(h.x - 16, h.y + 14);
            ctx.lineTo(h.x + 16, h.y + 14);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#78350f';
            ctx.fillRect(h.x - 3, h.y + 14, 6, 10);
          }
        }

        for (const g of gates) {
          const gapW = (g as Gate & { gapW?: number }).gapW ?? 140;
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 5;
          ctx.shadowColor = '#22d3ee';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.moveTo(g.x, g.y - 30);
          ctx.lineTo(g.x, g.y + 30);
          ctx.moveTo(g.x + gapW, g.y - 30);
          ctx.lineTo(g.x + gapW, g.y + 30);
          ctx.stroke();
          ctx.shadowBlur = 0;
          // flag
          ctx.fillStyle = '#f43f5e';
          ctx.beginPath();
          ctx.moveTo(g.x, g.y - 30);
          ctx.lineTo(g.x + 18, g.y - 22);
          ctx.lineTo(g.x, g.y - 14);
          ctx.closePath();
          ctx.fill();
        }

        // skier
        if (invuln <= 0 || Math.floor(elapsed * 12) % 2 === 0) {
          const sy = H - 90;
          ctx.save();
          ctx.translate(skierX, sy);
          // skis
          ctx.strokeStyle = '#f43f5e';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(-12, 14);
          ctx.lineTo(-6, -4);
          ctx.moveTo(12, 14);
          ctx.lineTo(6, -4);
          ctx.stroke();
          // body
          ctx.fillStyle = '#1d4ed8';
          ctx.beginPath();
          ctx.ellipse(0, -10, 12, 16, 0, 0, Math.PI * 2);
          ctx.fill();
          // head
          ctx.fillStyle = '#fde68a';
          ctx.beginPath();
          ctx.arc(0, -30, 9, 0, Math.PI * 2);
          ctx.fill();
          // goggles
          ctx.fillStyle = '#22d3ee';
          ctx.fillRect(-7, -34, 14, 5);
          // poles
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-14, -6);
          ctx.lineTo(-22, 12);
          ctx.moveTo(14, -6);
          ctx.lineTo(22, 12);
          ctx.stroke();
          // spray
          if (started && !ended && Math.random() < 0.4) {
            ctx.fillStyle = 'rgba(255,255,255,.7)';
            ctx.beginPath();
            ctx.arc((Math.random() - 0.5) * 20, 16, 3, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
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

        ctx.fillStyle = '#0f172a';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = combo > 1 ? '#22d3ee' : '#64748b';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(combo > 1 ? `STREAK ×${gateStreak}` : `${Math.floor(dist)}m`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = lives <= 1 ? '#f43f5e' : '#0f172a';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText('♥'.repeat(Math.max(0, lives)), W - 18, 32);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(15,23,42,.45)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#0f172a';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Lives: ${lives} Streak: ${gateStreak}`, 20, 30);
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(skierX - 12, H - 110, 24, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('AVALANCHE ACE', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Mouse / A-D to carve · dodge rocks & trees · thread cyan gates for streaks', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Wipeout — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${Math.floor(dist)}m · best streak ${gateStreak} · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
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
        canvas.removeEventListener('pointermove', onMove);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (!started) { if (action === 'jump') started = true; return; }
        if (ended) { if (action === 'jump') reset(); return; }
        if (action === 'left') skierX = Math.max(30, skierX - 36);
        else if (action === 'right') skierX = Math.min(W - 30, skierX + 36);
      }
    };
  }
};
export default engine;
