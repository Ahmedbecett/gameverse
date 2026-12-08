import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Siege Archer — original GameVerse Studio physics archery.
   Drag to aim bow, wind affects arrows, destroy castle walls for points.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Brick = { x: number; y: number; w: number; h: number; hp: number; alive: boolean; col: string };
type Arrow = { x: number; y: number; vx: number; vy: number; alive: boolean; stuck: boolean };
type Unit = { x: number; y: number; hp: number; alive: boolean; dir: number; t: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    const GROUND = H - 56;
    const ARCHER = { x: 90, y: GROUND - 40 };

    let bricks: Brick[] = [];
    let arrows: Arrow[] = [];
    let units: Unit[] = [];
    let power = 0, aiming = false, aimA = -0.6;
    let shots = 0, maxShots = 12, score = 0, best = bestScore.get('siege-archer');
    let wave = 1, wind = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, unitT = 3;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const buildCastle = (lv: number) => {
      bricks = [];
      arrows = [];
      units = [];
      const baseX = W - 240;
      const cols = 4, rows = 5 + Math.min(3, lv);
      const bw = 50, bh = 24;
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          if (r > 0 && Math.random() < 0.08) continue;
          bricks.push({
            x: baseX + c * bw,
            y: GROUND - (r + 1) * bh,
            w: bw - 2,
            h: bh - 2,
            hp: r < 2 ? 2 : 1,
            alive: true,
            col: r % 2 === 0 ? '#94a3b8' : '#64748b'
          });
        }
      wind = (Math.random() - 0.5) * 60;
    };

    const reset = () => {
      shots = 0; maxShots = 12; score = 0; wave = 1;
      power = 0; aiming = false; aimA = -0.6;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; unitT = 3;
      particles = [];
      buildCastle(1);
      hooks.onScore(0);
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 30;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 140) particles.splice(0, particles.length - 140);
    };

    const release = () => {
      if (!aiming || paused || ended || shots >= maxShots) { aiming = false; power = 0; return; }
      aiming = false;
      const p = power;
      power = 0;
      if (p < 0.08) return;
      shots++;
      const speed = 380 + p * 420;
      arrows.push({
        x: ARCHER.x,
        y: ARCHER.y,
        vx: Math.cos(aimA) * speed,
        vy: Math.sin(aimA) * speed,
        alive: true,
        stuck: false
      });
      audio.beep(420, 0.08, 'triangle', 0.04, 620);
      hooks.onScore(score);
    };

    const onPointer = (e: PointerEvent) => {
      audio.unlock();
      if (e.type === 'pointerup') { release(); return; }
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const py = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      aimA = Math.atan2(py - ARCHER.y, px - ARCHER.x);
      aimA = Math.max(-1.4, Math.min(0.1, aimA));
      if (e.type === 'pointerdown') { aiming = true; power = 0.1; }
    };
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      if (ended && down && (e.key === ' ' || e.key === 'Enter')) { reset(); return; }
      if (!started && down) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (down && (e.key === 'p' || e.key === 'P')) { paused = !paused; return; }
      if (down && e.key === 'ArrowUp') aimA = Math.max(-1.4, aimA - 0.06);
      if (down && e.key === 'ArrowDown') aimA = Math.min(0.1, aimA + 0.06);
      if (e.key === ' ' || e.key === 'Enter') {
        if (down) { aiming = true; power = Math.max(power, 0.1); }
        else release();
        e.preventDefault?.();
      }
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', onPointer);
    canvas.addEventListener('pointerup', onPointer);
    canvas.addEventListener('pointermove', onPointer);

    const nextWave = () => {
      if (wave >= 6) {
        ended = true;
        score += shots < maxShots ? (maxShots - shots) * 50 : 0;
        audio.chord([523, 659, 784, 1047], 0.16, 'triangle', 0.05);
        if (score > best) { best = score; bestScore.submit('siege-archer', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
        return;
      }
      wave++;
      shots = 0;
      maxShots = Math.max(8, 12 - wave);
      buildCastle(wave);
      wind = (Math.random() - 0.5) * (40 + wave * 12);
      audio.chord([440, 554, 659], 0.1, 'triangle', 0.045);
      hooks.onScore(score);
    };

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (aiming) power = Math.min(1, power + dt * 0.85);

        // units walk toward castle
        unitT -= dt;
        if (unitT <= 0) {
          unitT = Math.max(2, 5 - wave * 0.4);
          units.push({ x: ARCHER.x + 40, y: GROUND - 14, hp: 1, alive: true, dir: 1, t: 0 });
        }
        for (const u of units) {
          if (!u.alive) continue;
          u.x += 40 * dt;
          u.t += dt;
          // damage bricks they touch (siege rams)
          for (const b of bricks) {
            if (!b.alive) continue;
            if (u.x > b.x - 8 && u.x < b.x + b.w + 8 && Math.abs(u.y - (b.y + b.h)) < 30) {
              b.hp -= 0.4 * dt * 10;
              if (b.hp <= 0) {
                b.alive = false;
                score += 5;
                burst(b.x + b.w / 2, b.y + b.h / 2, '#94a3b8', 8);
                hooks.onScore(score);
              }
            }
          }
          if (u.x > W - 40) u.alive = false;
        }
        units = units.filter((u) => u.alive);

        // arrows physics
        for (const a of arrows) {
          if (!a.alive || a.stuck) continue;
          a.vy += 700 * dt;
          a.vx += wind * dt;
          a.x += a.vx * dt;
          a.y += a.vy * dt;
          if (a.y > GROUND - 4) {
            a.y = GROUND - 4;
            a.stuck = true;
            a.alive = false;
            burst(a.x, a.y, '#854d0e', 6);
          }
          for (const b of bricks) {
            if (!b.alive) continue;
            if (a.x > b.x && a.x < b.x + b.w && a.y > b.y && a.y < b.y + b.h) {
              b.hp -= 1;
              a.alive = false;
              if (b.hp <= 0) {
                b.alive = false;
                score += 25 + wave * 5;
                burst(b.x + b.w / 2, b.y + b.h / 2, b.col, 14);
                audio.beep(360, 0.07, 'square', 0.04);
              } else {
                score += 5;
                burst(a.x, a.y, '#e2e8f0', 6);
                audio.beep(280, 0.05, 'square', 0.035);
              }
              hooks.onScore(score);
              break;
            }
          }
          if (a.x > W + 40 || a.y > H + 40) a.alive = false;
        }
        arrows = arrows.filter((a) => a.alive);

        // wave clear check
        if (bricks.every((b) => !b.alive) && arrows.length === 0) {
          nextWave();
        } else if (shots >= maxShots && arrows.length === 0) {
          // out of shots this wave — move on with partial damage
          nextWave();
        }

        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 200 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#1a1408');
        bg.addColorStop(0.6, '#152038');
        bg.addColorStop(1, '#1a2a1a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // sun
        ctx.fillStyle = 'rgba(253,224,71,.2)';
        ctx.beginPath(); ctx.arc(W - 80, 60, 36, 0, Math.PI * 2); ctx.fill();

        // ground
        ctx.fillStyle = '#1a2e1a';
        ctx.fillRect(0, GROUND, W, H - GROUND);
        ctx.fillStyle = '#2d5a2d';
        ctx.fillRect(0, GROUND, W, 5);

        // wind indicator
        ctx.fillStyle = 'rgba(148,163,184,.7)';
        ctx.font = '600 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`WIND ${wind >= 0 ? '→' : '←'} ${Math.abs(Math.round(wind))}`, W / 2, 56);

        // bricks
        for (const b of bricks) {
          if (!b.alive) continue;
          ctx.fillStyle = b.hp > 1 ? b.col : '#475569';
          ctx.fillRect(b.x, b.y, b.w, b.h);
          ctx.strokeStyle = 'rgba(15,23,42,.6)';
          ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
        }

        // units
        for (const u of units) {
          if (!u.alive) continue;
          ctx.fillStyle = '#f43f5e';
          ctx.beginPath(); ctx.arc(u.x, u.y, 8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(u.x - 2, u.y - 2, 2, 0, Math.PI * 2); ctx.fill();
        }

        // arrows
        for (const a of arrows) {
          const ang = a.stuck ? Math.atan2(GROUND - a.y, 10) : Math.atan2(a.vy, a.vx);
          ctx.save();
          ctx.translate(a.x, a.y);
          ctx.rotate(a.stuck ? -1.2 : ang);
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(8, 0); ctx.stroke();
          ctx.fillStyle = '#94a3b8';
          ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(4, -4); ctx.lineTo(4, 4); ctx.closePath(); ctx.fill();
          ctx.restore();
        }

        // archer + bow
        ctx.fillStyle = '#22d3ee';
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(ARCHER.x, ARCHER.y, 14, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ARCHER.x, ARCHER.y, 24, aimA - 0.8, aimA + 0.8);
        ctx.stroke();
        if (aiming) {
          ctx.strokeStyle = `rgba(253,224,71,${0.4 + power * 0.6})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 8]);
          ctx.beginPath();
          ctx.moveTo(ARCHER.x, ARCHER.y);
          ctx.lineTo(ARCHER.x + Math.cos(aimA) * (90 + power * 140), ARCHER.y + Math.sin(aimA) * (90 + power * 140));
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(15,23,42,.85)';
          ctx.fillRect(ARCHER.x - 34, ARCHER.y + 28, 68, 10);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(ARCHER.x - 32, ARCHER.y + 30, 64 * power, 6);
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 16, 30);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`WAVE ${wave}/6`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = shots >= maxShots - 2 ? '#f43f5e' : '#fde047';
        ctx.fillText(`ARROWS ${Math.max(0, maxShots - shots)}`, W - 16, 30);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#152038';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Wave: ${wave} Arrows: ${maxShots - shots}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('SIEGE ARCHER', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Hold to charge · aim with pointer / ↑ ↓ · release · mind the wind', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Siege Complete — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Space / Restart to besiege again' : 'Press P or Pause to resume', W / 2, H / 2 + 26);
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
        if (action === 'jump') {
          if (down) { if (!started) started = true; else { aiming = true; power = Math.max(power, 0.1); } }
          else release();
        }
      }
    };
  }
};
export default engine;
