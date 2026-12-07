import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Space Farm — original GameVerse Studio cozy grid farm.
   Plant, water, harvest alien crops; meteors threaten fields; day timer scoring.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

const COLS = 8;
const ROWS = 5;
const CELL = 72;
const OX = (W - COLS * CELL) / 2;
const OY = 100;

type Crop = { seed: number; growth: number; watered: boolean } | null;
type Meteor = { x: number; y: number; tx: number; ty: number; t: number; alive: boolean };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let plots: Crop[][] = [];
    let meteors: Meteor[] = [];
    let gold = 30, score = 0, best = bestScore.get('space-farm');
    let day = 1, dayT = 45, selectedSeed = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, meteorT = 12;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const SEEDS = [
      { name: 'Lumen Pod', cost: 5, grow: 8, value: 20, col: '#fde047' },
      { name: 'Nebula Berry', cost: 12, grow: 14, value: 45, col: '#a855f7' },
      { name: 'Comet Melon', cost: 25, grow: 22, value: 95, col: '#22d3ee' }
    ];

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 30;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 140) particles.splice(0, particles.length - 140);
    };

    const reset = () => {
      plots = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => null));
      meteors = [];
      gold = 30; score = 0; day = 1; dayT = 45; selectedSeed = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; meteorT = 14;
      particles = []; floats = [];
      hooks.onScore(0);
    };

    const endRun = () => {
      ended = true;
      audio.chord([330, 262, 196], 0.18, 'sawtooth', 0.05);
      if (score > best) { best = score; bestScore.submit('space-farm', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const plant = (c: number, r: number) => {
      const seed = SEEDS[selectedSeed];
      if (plots[r][c]) return;
      if (gold < seed.cost) {
        audio.beep(160, 0.06, 'square', 0.03);
        return;
      }
      gold -= seed.cost;
      plots[r][c] = { seed: selectedSeed, growth: 0, watered: false };
      audio.beep(440, 0.06, 'sine', 0.035, 560);
      burst(OX + c * CELL + CELL / 2, OY + r * CELL + CELL / 2, seed.col, 8);
      hooks.onScore(score);
    };

    const waterOrHarvest = (c: number, r: number) => {
      const p = plots[r][c];
      if (!p) return;
      const seed = SEEDS[p.seed];
      if (p.growth >= 1) {
        // harvest
        const bonus = p.watered ? 1.3 : 1;
        const gain = Math.floor(seed.value * bonus);
        gold += gain;
        score += gain;
        plots[r][c] = null;
        floats.push({
          x: OX + c * CELL + CELL / 2,
          y: OY + r * CELL + 20,
          text: `+${gain}`,
          life: 0.8,
          col: '#fde047'
        });
        audio.chord([523, 659, 784], 0.1, 'triangle', 0.05);
        burst(OX + c * CELL + CELL / 2, OY + r * CELL + CELL / 2, seed.col, 14);
        hooks.onScore(score);
      } else if (!p.watered) {
        p.watered = true;
        p.growth = Math.min(1, p.growth + 0.25);
        audio.beep(520, 0.05, 'sine', 0.03, 640);
        hooks.onScore(score);
      }
    };

    const onPointer = (e: PointerEvent) => {
      if (e.type !== 'pointerdown') return;
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || W);
      const py = ((e.clientY - rect.top) * H) / (rect.height || H);

      // seed selector
      if (py > OY + ROWS * CELL + 16 && py < OY + ROWS * CELL + 76) {
        for (let i = 0; i < 3; i++) {
          const bx = OX + i * 170;
          if (px > bx && px < bx + 160) {
            selectedSeed = i;
            audio.beep(480 + i * 60, 0.05, 'triangle', 0.03);
            return;
          }
        }
      }

      const c = Math.floor((px - OX) / CELL);
      const r = Math.floor((py - OY) / CELL);
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return;
      const p = plots[r][c];
      if (!p) plant(c, r);
      else waterOrHarvest(c, r);
    };
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === '1') selectedSeed = 0;
      if (e.key === '2') selectedSeed = 1;
      if (e.key === '3') selectedSeed = 2;
    };
    canvas.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        dayT -= dt;
        if (dayT <= 0) {
          day++;
          dayT = 45;
          score += 50 * day;
          gold += 15;
          audio.chord([440, 554, 659], 0.1, 'triangle', 0.045);
          floats.push({ x: W / 2, y: 60, text: `DAY ${day} +bonus`, life: 1.2, col: '#22d3ee' });
          hooks.onScore(score);
          if (day > 8) {
            ended = true;
            score += gold * 2;
            audio.chord([523, 659, 784, 1047], 0.16, 'triangle', 0.05);
            if (score > best) { best = score; bestScore.submit('space-farm', score); }
            hooks.onScore(score);
            hooks.onEnd(score);
          }
        }

        // grow watered crops
        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++) {
            const p = plots[r][c];
            if (p && p.watered && p.growth < 1) {
              const seed = SEEDS[p.seed];
              p.growth = Math.min(1, p.growth + dt / seed.grow);
            }
          }

        // meteors
        meteorT -= dt;
        if (meteorT <= 0) {
          meteorT = Math.max(6, 14 - day * 0.8);
          const c = (Math.random() * COLS) | 0;
          const r = (Math.random() * ROWS) | 0;
          meteors.push({
            x: Math.random() * W,
            y: -30,
            tx: OX + c * CELL + CELL / 2,
            ty: OY + r * CELL + CELL / 2,
            t: 0,
            alive: true
          });
        }
        for (const m of meteors) {
          if (!m.alive) continue;
          m.t += dt * 0.55;
          m.x = m.x + (m.tx - m.x) * Math.min(1, dt * 2.5);
          m.y = m.y + (m.ty - m.y) * Math.min(1, dt * 2.5);
          if (m.t >= 1 || Math.hypot(m.x - m.tx, m.y - m.ty) < 8) {
            m.alive = false;
            shake = 10;
            burst(m.tx, m.ty, '#f43f5e', 20);
            audio.beep(140, 0.16, 'sawtooth', 0.05, 70);
            // destroy crop in that plot
            const c = Math.floor((m.tx - OX) / CELL);
            const r = Math.floor((m.ty - OY) / CELL);
            if (c >= 0 && r >= 0 && c < COLS && r < ROWS && plots[r][c]) {
              plots[r][c] = null;
            }
          }
        }
        meteors = meteors.filter((m) => m.alive);

        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 36 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0a0618');
        bg.addColorStop(1, '#121a33');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        // stars
        ctx.fillStyle = 'rgba(226,232,240,.45)';
        for (let i = 0; i < 50; i++) ctx.fillRect((i * 131) % W, (i * 67) % 80, 1.5, 1.5);

        // plots
        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++) {
            const x = OX + c * CELL, y = OY + r * CELL;
            const p = plots[r][c];
            ctx.fillStyle = p ? 'rgba(88,28,35,.9)' : 'rgba(30,41,59,.85)';
            ctx.fillRect(x + 3, y + 3, CELL - 6, CELL - 6);
            ctx.strokeStyle = 'rgba(148,163,184,.3)';
            ctx.strokeRect(x + 3, y + 3, CELL - 6, CELL - 6);
            if (p) {
              const seed = SEEDS[p.seed];
              const cx = x + CELL / 2, cy = y + CELL / 2;
              if (p.growth < 1) {
                // sprout
                const h = 8 + p.growth * 28;
                ctx.strokeStyle = '#4ade80';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(cx, cy + 16);
                ctx.lineTo(cx, cy + 16 - h);
                ctx.stroke();
                if (p.growth > 0.3) {
                  ctx.fillStyle = '#22c55e';
                  ctx.beginPath();
                  ctx.ellipse(cx - 8, cy + 8 - h * 0.5, 8, 5, -0.4, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.beginPath();
                  ctx.ellipse(cx + 8, cy + 6 - h * 0.6, 8, 5, 0.4, 0, Math.PI * 2);
                  ctx.fill();
                }
                if (p.watered) {
                  ctx.fillStyle = '#22d3ee';
                  ctx.beginPath(); ctx.arc(x + CELL - 14, y + 14, 4, 0, Math.PI * 2); ctx.fill();
                }
              } else {
                const g = ctx.createRadialGradient(cx - 5, cy - 5, 3, cx, cy, 22);
                g.addColorStop(0, 'rgba(255,255,255,.5)');
                g.addColorStop(1, seed.col);
                ctx.fillStyle = g;
                ctx.shadowColor = seed.col;
                ctx.shadowBlur = 14;
                ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.fill();
                ctx.shadowBlur = 0;
                ctx.fillStyle = '#0f172a';
                ctx.font = 'bold 12px system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('$' + seed.value, cx, cy + 1);
              }
            }
          }

        // meteors
        for (const m of meteors) {
          ctx.fillStyle = '#f43f5e';
          ctx.shadowColor = '#f97316';
          ctx.shadowBlur = 16;
          ctx.beginPath(); ctx.arc(m.x, m.y, 12, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = 'rgba(251,146,60,.6)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(m.x - (m.tx - m.x) * 0.3, m.y - (m.ty - m.y) * 0.3);
          ctx.stroke();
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
          ctx.font = 'bold 18px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(f.text, f.x, f.y);
        }
        ctx.globalAlpha = 1;

        // HUD
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`💰 ${gold} · SCORE ${score}`, 16, 30);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(`DAY ${day}/8 · ${dayT.toFixed(0)}s`, W / 2, 30);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#f43f5e';
        ctx.fillText(meteors.length ? '☄ INBOUND' : 'sky clear', W - 16, 30);

        // seed bar
        const sy = OY + ROWS * CELL + 16;
        SEEDS.forEach((s, i) => {
          const bx = OX + i * 170;
          const active = i === selectedSeed;
          const afford = gold >= s.cost;
          ctx.fillStyle = active ? 'rgba(34,211,238,.2)' : 'rgba(15,23,42,.9)';
          ctx.strokeStyle = active ? '#22d3ee' : afford ? s.col : '#64748b';
          ctx.lineWidth = active ? 3 : 1.5;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(bx, sy, 160, 56, 10) : ctx.rect(bx, sy, 160, 56);
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = afford ? '#e2e8f0' : '#64748b';
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`${i + 1}. ${s.name}`, bx + 80, sy + 24);
          ctx.font = '12px system-ui, sans-serif';
          ctx.fillStyle = afford ? '#fde047' : '#64748b';
          ctx.fillText(`$${s.cost} → $${s.value}`, bx + 80, sy + 42);
        });

        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 8);
        ctx.restore();
      } else {
        ctx.fillStyle = '#121a33';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Gold: ${gold} Score: ${score} Day: ${day}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('SPACE FARM', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Pick seed 1-3 · tap plot to plant · tap again to water · tap ripe to harvest', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Harvest Moon — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `Survived ${day} days · Space / Restart` : 'Press P or Pause to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        canvas.removeEventListener('pointerdown', onPointer);
        window.removeEventListener('keydown', key);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (down && action === 'jump') { if (!started) started = true; }
      }
    };
  }
};
export default engine;
