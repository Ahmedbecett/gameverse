import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Astro Miner — original GameVerse Studio mining arcade.
   Thrust around an asteroid field, drill cores, dodge debris, beat the fuel clock.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Rock = { x: number; y: number; r: number; hp: number; ore: number; alive: boolean; vx: number; vy: number };
type Debris = { x: number; y: number; vx: number; vy: number; life: number; r: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let mx = W / 2, my = H / 2, vx = 0, vy = 0, angle = -Math.PI / 2;
    let fuel = 100, cargo = 0, score = 0, best = bestScore.get('astro-miner');
    let rocks: Rock[] = [];
    let debris: Debris[] = [];
    let drillT = 0, invT = 0, elapsed = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, target: Rock | null = null;
    const keys = new Set<string>();
    let pointerDown = false, pointerX = 0, pointerY = 0;

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 30;
        debris.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5, r: 3 });
      }
      if (debris.length > 160) debris.splice(0, debris.length - 160);
    };

    const spawnRocks = (n: number) => {
      rocks = [];
      for (let i = 0; i < n; i++) {
        const edge = (Math.random() * 4) | 0;
        let x = 0, y = 0;
        if (edge === 0) { x = Math.random() * W; y = -30; }
        else if (edge === 1) { x = W + 30; y = Math.random() * H; }
        else if (edge === 2) { x = Math.random() * W; y = H + 30; }
        else { x = -30; y = Math.random() * H; }
        rocks.push({
          x, y,
          r: 18 + Math.random() * 22,
          hp: 2 + Math.floor(Math.random() * 3),
          ore: 1 + Math.floor(Math.random() * 3),
          alive: true,
          vx: (Math.random() - 0.5) * 30,
          vy: (Math.random() - 0.5) * 30
        });
      }
    };

    const reset = () => {
      mx = W / 2; my = H / 2; vx = 0; vy = 0; angle = -Math.PI / 2;
      fuel = 100; cargo = 0; score = 0;
      debris = []; drillT = 0; invT = 0; elapsed = 0;
      paused = false; ended = false; started = false;
      shake = 0; target = null;
      keys.clear(); pointerDown = false;
      spawnRocks(8);
      hooks.onScore(0);
    };

    const endRun = (win: boolean) => {
      ended = true;
      score += cargo * 30;
      if (win) score += Math.floor(fuel) * 5;
      audio.chord(win ? [523, 659, 784] : [330, 262, 196], 0.18, win ? 'triangle' : 'sawtooth', 0.05);
      if (score > best) { best = score; bestScore.submit('astro-miner', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      const k = e.key;
      if (down) {
        if (ended) { if (k === ' ' || k === 'Enter') reset(); return; }
        if (k === 'p' || k === 'P') { paused = !paused; return; }
        if (!started) { if (k === ' ' || k === 'Enter') { started = true; return; } }
        keys.add(k);
      } else keys.delete(k);
    };
    const onPointer = (e: PointerEvent) => {
      audio.unlock();
      if (e.type === 'pointerup') { pointerDown = false; return; }
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      pointerDown = true;
      const rect = canvas.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) * W) / (rect.width || W);
      pointerY = ((e.clientY - rect.top) * H) / (rect.height || H);
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', onPointer);
    canvas.addEventListener('pointerup', onPointer);
    canvas.addEventListener('pointermove', onPointer);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (invT > 0) invT -= dt;

        // thrust
        let thrust = 0, turn = 0;
        if (keys.has('ArrowLeft') || keys.has('a')) turn -= 1;
        if (keys.has('ArrowRight') || keys.has('d')) turn += 1;
        if (keys.has('ArrowUp') || keys.has('w')) thrust = 1;
        if (keys.has('ArrowDown') || keys.has('s')) thrust = -0.5;
        if (pointerDown) {
          const dx = pointerX - mx, dy = pointerY - my;
          angle = Math.atan2(dy, dx);
          thrust = 1;
        }
        angle += turn * 2.8 * dt;
        if (thrust !== 0 && fuel > 0) {
          vx += Math.cos(angle) * 220 * thrust * dt;
          vy += Math.sin(angle) * 220 * thrust * dt;
          fuel = Math.max(0, fuel - Math.abs(thrust) * 4 * dt);
          if (thrust > 0 && Math.random() < 0.3) {
            debris.push({
              x: mx - Math.cos(angle) * 16,
              y: my - Math.sin(angle) * 16,
              vx: -Math.cos(angle) * 80 + (Math.random() - 0.5) * 30,
              vy: -Math.sin(angle) * 80 + (Math.random() - 0.5) * 30,
              life: 0.3, r: 2
            });
          }
        }
        // drag
        vx *= 0.99;
        vy *= 0.99;
        const spd = Math.hypot(vx, vy);
        if (spd > 280) { vx = (vx / spd) * 280; vy = (vy / spd) * 280; }
        mx += vx * dt;
        my += vy * dt;
        // wrap
        if (mx < -20) mx = W + 20;
        if (mx > W + 20) mx = -20;
        if (my < -20) my = H + 20;
        if (my > H + 20) my = -20;

        // rocks drift + spawn
        for (const r of rocks) {
          if (!r.alive) continue;
          r.x += r.vx * dt;
          r.y += r.vy * dt;
          if (r.x < -60) r.x = W + 60;
          if (r.x > W + 60) r.x = -60;
          if (r.y < -60) r.y = H + 60;
          if (r.y > H + 60) r.y = -60;
        }
        if (rocks.filter((r) => r.alive).length < 6 && Math.random() < dt * 0.4) {
          rocks.push({
            x: Math.random() * W, y: -30,
            r: 18 + Math.random() * 20,
            hp: 2 + Math.floor(Math.random() * 3),
            ore: 1 + Math.floor(Math.random() * 3),
            alive: true,
            vx: (Math.random() - 0.5) * 30,
            vy: 20 + Math.random() * 20
          });
        }

        // drill nearest rock
        target = null;
        let bestD = 999;
        for (const r of rocks) {
          if (!r.alive) continue;
          const d = Math.hypot(r.x - mx, r.y - my);
          if (d < r.r + 28 && d < bestD) { bestD = d; target = r; }
        }
        if (target) {
          drillT += dt;
          fuel = Math.max(0, fuel - 2 * dt);
          if (drillT > 0.35) {
            drillT = 0;
            target.hp--;
            burst(target.x, target.y, '#fde047', 6);
            audio.beep(400 + Math.random() * 80, 0.05, 'square', 0.035);
            if (target.hp <= 0) {
              target.alive = false;
              cargo += target.ore;
              score += target.ore * 15;
              burst(target.x, target.y, '#a855f7', 16);
              audio.chord([660, 880], 0.08, 'triangle', 0.045);
              hooks.onScore(score);
            }
          }
        } else drillT = 0;

        // collisions (ship)
        if (invT <= 0) {
          for (const r of rocks) {
            if (!r.alive) continue;
            if (Math.hypot(r.x - mx, r.y - my) < r.r + 10) {
              invT = 1.2;
              fuel = Math.max(0, fuel - 12);
              shake = 10;
              vx = (mx - r.x) * 3;
              vy = (my - r.y) * 3;
              burst(mx, my, '#f43f5e', 14);
              audio.beep(160, 0.14, 'sawtooth', 0.05, 80);
              break;
            }
          }
        }

        for (const d of debris) {
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.life -= dt;
        }
        debris = debris.filter((d) => d.life > 0);

        hooks.onScore(score);
        if (fuel <= 0) endRun(cargo >= 8);
        if (cargo >= 15) endRun(true);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.7);
        bg.addColorStop(0, '#0c1228');
        bg.addColorStop(1, '#03060f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        // stars
        ctx.fillStyle = 'rgba(226,232,240,.5)';
        for (let i = 0; i < 60; i++) {
          const sx = (i * 137) % W;
          const sy = (i * 89) % H;
          ctx.fillRect(sx, sy, 1.5, 1.5);
        }

        for (const r of rocks) {
          if (!r.alive) continue;
          const g = ctx.createRadialGradient(r.x - r.r * 0.3, r.y - r.r * 0.3, 2, r.x, r.y, r.r);
          g.addColorStop(0, '#94a3b8');
          g.addColorStop(1, '#475569');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = r === target ? '#fde047' : 'rgba(15,23,42,.6)';
          ctx.lineWidth = r === target ? 3 : 2;
          ctx.stroke();
          // ore flecks
          ctx.fillStyle = '#fde047';
          ctx.beginPath(); ctx.arc(r.x + r.r * 0.3, r.y - r.r * 0.2, 3, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(r.x - r.r * 0.2, r.y + r.r * 0.3, 2.5, 0, Math.PI * 2); ctx.fill();
        }

        for (const d of debris) {
          ctx.globalAlpha = Math.max(0, d.life / 0.5);
          ctx.fillStyle = '#fde047';
          ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        // ship
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(angle);
        if (invT > 0 && Math.floor(elapsed * 12) % 2 === 0) ctx.globalAlpha = 0.4;
        ctx.fillStyle = '#22d3ee';
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(-10, -10);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-10, 10);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(2, 0, 3, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.globalAlpha = 1;

        // drill line
        if (target) {
          ctx.strokeStyle = 'rgba(253,224,71,.6)';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 6]);
          ctx.beginPath();
          ctx.moveTo(mx, my);
          ctx.lineTo(target.x, target.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 16, 30);
        ctx.textAlign = 'center';
        ctx.fillStyle = fuel < 25 ? '#f43f5e' : '#94a3b8';
        ctx.fillText(`FUEL ${fuel.toFixed(0)}%`, W / 2, 30);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#fde047';
        ctx.fillText(`CARGO ${cargo}/15`, W - 16, 30);
        // fuel bar
        ctx.fillStyle = 'rgba(148,163,184,.25)';
        ctx.fillRect(20, 40, W - 40, 8);
        ctx.fillStyle = fuel < 25 ? '#f43f5e' : '#22d3ee';
        ctx.fillRect(20, 40, (W - 40) * (fuel / 100), 8);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#03060f';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Fuel: ${fuel.toFixed(0)} Cargo: ${cargo}`, 20, 30);
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath(); ctx.arc(mx, my, 10, 0, Math.PI * 2); ctx.fill();
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('ASTRO MINER', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('WASD / arrows thrust · hold pointer toward rock to drill · bank 15 ore', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Run Complete — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${cargo} ore mined · Space / Restart` : 'Press P or Pause to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', key);
        window.removeEventListener('keyup', key);
        canvas.removeEventListener('pointerdown', onPointer);
        canvas.removeEventListener('pointerup', onPointer);
        canvas.removeEventListener('pointermove', onPointer);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (action === 'jump') { if (!started) started = true; else keys.add('ArrowUp'); }
        if (action === 'left') keys.add('ArrowLeft');
        if (action === 'right') keys.add('ArrowRight');
      }
    };
  }
};
export default engine;
