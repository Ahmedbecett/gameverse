import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Bloom Battle — original GameVerse Studio garden tower defense.
   Plant sunflowers for energy, snap peas onto lanes against the swarm.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Plant = { kind: 'sun' | 'pea'; lane: number; col: number; cool: number; sun: number };
type Enemy = { lane: number; x: number; hp: number; speed: number };
type Shot = { lane: number; x: number; dmg: number };
type SunOrb = { x: number; y: number; vy: number; life: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    const LANES = 5;
    const COLS = 8;
    const OX = 120;
    const OY = 70;
    const CW = 78;
    const CH = 62;
    const laneY = (ln: number) => OY + ln * CH + CH / 2;

    let plants: Plant[] = [];
    let enemies: Enemy[] = [];
    let shots: Shot[] = [];
    let suns: SunOrb[] = [];
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let energy = 120, score = 0, best = bestScore.get('bloom-battle');
    let wave = 1, spawnT = 3, waveT = 0, sunT = 4;
    let selected: 'sun' | 'pea' | null = null;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0;
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];
    const baseX = 50;

    const COST = { sun: 50, pea: 100 };

    const reset = () => {
      plants = []; enemies = []; shots = []; suns = [];
      energy = 120; score = 0; wave = 1; spawnT = 3; waveT = 0; sunT = 4;
      selected = null;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0;
      particles = []; floats = [];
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

    const spawnWave = () => {
      const n = 3 + wave * 2;
      for (let i = 0; i < n; i++) {
        enemies.push({
          lane: (Math.random() * LANES) | 0,
          x: W + 20 + i * 40,
          hp: 2 + Math.floor(wave / 2),
          speed: 22 + wave * 4 + Math.random() * 10
        });
      }
      floats.push({ x: W / 2, y: 50, text: `WAVE ${wave}`, life: 1.2, col: '#f43f5e' });
      audio.chord([330, 392, 440], 0.14, 'sawtooth', 0.045);
    };

    const cellAt = (px: number, py: number): { lane: number; col: number } | null => {
      const col = Math.floor((px - OX) / CW);
      const lane = Math.floor((py - OY) / CH);
      if (col < 0 || col >= COLS || lane < 0 || lane >= LANES) return null;
      return { lane, col };
    };

    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const py = ((e.clientY - rect.top) * H) / (rect.height || rect.height);

      // toolbar
      if (py < 56) {
        if (px < 110) selected = 'sun';
        else if (px < 210) selected = 'pea';
        else selected = null;
        return;
      }

      // collect sun
      for (const s of suns) {
        if (Math.hypot(s.x - px, s.y - py) < 28) {
          s.life = 0;
          energy += 25;
          audio.beep(880, 0.06, 'sine', 0.04);
          floats.push({ x: s.x, y: s.y, text: '+25', life: 0.5, col: '#fde047' });
          hooks.onScore(score);
          return;
        }
      }

      const cell = cellAt(px, py);
      if (!cell || !selected) return;
      const exists = plants.find((p) => p.lane === cell.lane && p.col === cell.col);
      if (exists) return;
      if (energy < COST[selected]) {
        audio.beep(160, 0.08, 'square', 0.035);
        floats.push({ x: px, y: py, text: 'NO ☀', life: 0.5, col: '#f43f5e' });
        return;
      }
      energy -= COST[selected];
      plants.push({
        kind: selected,
        lane: cell.lane,
        col: cell.col,
        cool: selected === 'pea' ? 1.2 : 0,
        sun: 0
      });
      burst(OX + cell.col * CW + CW / 2, laneY(cell.lane), selected === 'sun' ? '#fde047' : '#22c55e', 12);
      audio.beep(selected === 'sun' ? 700 : 520, 0.07, 'triangle', 0.04);
      hooks.onScore(score);
    };
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') paused = !paused;
      if (e.key === '1') selected = 'sun';
      if (e.key === '2') selected = 'pea';
      if (e.key === 'q' || e.key === 'Escape') selected = null;
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        waveT += dt;

        // sun production
        sunT -= dt;
        if (sunT <= 0) {
          sunT = 5 + Math.random() * 3;
          suns.push({
            x: OX + Math.random() * (COLS * CW),
            y: OY + 10,
            vy: 40,
            life: 8
          });
        }
        for (const p of plants) {
          if (p.kind === 'sun') {
            p.sun += dt;
            if (p.sun >= 7) {
              p.sun = 0;
              const px = OX + p.col * CW + CW / 2;
              suns.push({ x: px, y: laneY(p.lane) - 10, vy: 30, life: 8 });
            }
          } else {
            p.cool -= dt;
            if (p.cool <= 0) {
              // enemy in lane?
              const inLane = enemies.some((en) => en.lane === p.lane && en.x > OX + p.col * CW);
              if (inLane) {
                p.cool = 1.4;
                shots.push({
                  lane: p.lane,
                  x: OX + p.col * CW + CW - 10,
                  dmg: 1
                });
                audio.beep(440, 0.04, 'square', 0.03);
              }
            }
          }
        }

        for (const s of suns) {
          s.y += s.vy * dt;
          s.life -= dt;
          if (s.y > laneY(LANES - 1) + 10) s.y = laneY(LANES - 1) + 10;
        }
        suns = suns.filter((s) => s.life > 0);

        // shots
        for (const sh of shots) sh.x += 280 * dt;
        for (const sh of shots) {
          for (const en of enemies) {
            if (en.lane !== sh.lane || en.hp <= 0) continue;
            if (Math.abs(en.x - sh.x) < 18) {
              en.hp -= sh.dmg;
              sh.x = W + 999;
              if (en.hp <= 0) {
                score += 20;
                burst(en.x, laneY(en.lane), '#a855f7', 12);
                audio.beep(600, 0.06, 'triangle', 0.04);
                floats.push({ x: en.x, y: laneY(en.lane) - 16, text: '+20', life: 0.5, col: '#fde047' });
                hooks.onScore(score);
              }
              break;
            }
          }
        }
        shots = shots.filter((sh) => sh.x < W + 20);

        // enemies
        for (const en of enemies) {
          if (en.hp <= 0) continue;
          en.x -= en.speed * dt;
          // eat plant
          for (const p of plants) {
            if (p.lane !== en.lane) continue;
            const px = OX + p.col * CW + CW / 2;
            if (Math.abs(en.x - px) < 24) {
              p.cool = 999; // dying mark
              // remove plant
              const idx = plants.indexOf(p);
              if (idx >= 0) plants.splice(idx, 1);
              burst(px, laneY(p.lane), '#22c55e', 10);
              audio.beep(220, 0.08, 'sawtooth', 0.04);
              break;
            }
          }
          if (en.x < baseX) {
            ended = true;
            shake = 16;
            audio.chord([300, 220, 150], 0.2, 'sawtooth', 0.05);
            if (score > best) { best = score; bestScore.submit('bloom-battle', score); }
            hooks.onScore(score);
            hooks.onEnd(score);
            break;
          }
        }
        enemies = enemies.filter((en) => en.hp > 0);

        // wave control
        spawnT -= dt;
        if (enemies.length === 0 && spawnT <= 0) {
          if (wave >= 8) {
            score += 500;
            ended = true;
            audio.chord([523, 659, 784, 1047], 0.18, 'triangle', 0.05);
            if (score > best) { best = score; bestScore.submit('bloom-battle', score); }
            hooks.onScore(score);
            hooks.onEnd(score);
            return;
          }
          wave++;
          spawnWave();
          spawnT = 6;
          energy += 50;
        }

        score += Math.floor(dt * 2);
        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 28 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        // lawn
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#052e16');
        bg.addColorStop(1, '#14532d');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        for (let ln = 0; ln < LANES; ln++)
          for (let c = 0; c < COLS; c++) {
            ctx.fillStyle = (ln + c) % 2 === 0 ? 'rgba(34,197,94,.35)' : 'rgba(22,163,74,.3)';
            ctx.fillRect(OX + c * CW, OY + ln * CH, CW - 2, CH - 2);
          }
        // base
        ctx.fillStyle = '#78350f';
        ctx.fillRect(20, OY, 40, LANES * CH);

        // toolbar
        ctx.fillStyle = 'rgba(15,23,42,.85)';
        ctx.fillRect(0, 0, W, 56);
        const tool = (x: number, label: string, cost: number, kind: 'sun' | 'pea') => {
          const active = selected === kind;
          ctx.fillStyle = active ? '#22c55e' : energy >= cost ? '#334155' : '#1e293b';
          ctx.beginPath();
          ctx.roundRect?.(x, 8, 92, 40, 8);
          ctx.fill();
          if (active) {
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
          ctx.fillStyle = energy >= cost ? '#fff' : '#64748b';
          ctx.font = '700 13px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${label} ${cost}`, x + 46, 28);
        };
        tool(8, 'SUNFLOWER', COST.sun, 'sun');
        tool(108, 'PEA', COST.pea, 'pea');
        ctx.fillStyle = '#fde047';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`☀ ${energy}`, 220, 34);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(`SCORE ${score}`, 320, 34);
        ctx.fillStyle = '#94a3b8';
        ctx.textAlign = 'right';
        ctx.fillText(`WAVE ${wave}/8 · ${enemies.length} foes`, W - 20, 34);

        for (const p of plants) {
          const x = OX + p.col * CW + CW / 2;
          const y = laneY(p.lane);
          if (p.kind === 'sun') {
            ctx.fillStyle = '#fde047';
            ctx.shadowColor = '#facc15';
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.arc(x, y, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 3;
            for (let i = 0; i < 8; i++) {
              const a = (i / 8) * Math.PI * 2;
              ctx.beginPath();
              ctx.moveTo(x + Math.cos(a) * 16, y + Math.sin(a) * 16);
              ctx.lineTo(x + Math.cos(a) * 24, y + Math.sin(a) * 24);
              ctx.stroke();
            }
          } else {
            ctx.fillStyle = '#22c55e';
            ctx.shadowColor = '#4ade80';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc(x, y, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#166534';
            ctx.fillRect(x + 8, y - 6, 16, 10);
            ctx.fillStyle = '#052e16';
            ctx.beginPath();
            ctx.arc(x - 5, y - 4, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        for (const en of enemies) {
          const y = laneY(en.lane);
          ctx.fillStyle = '#a855f7';
          ctx.shadowColor = '#c084fc';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.ellipse(en.x, y, 16, 20, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(en.x - 5, y - 6, 3, 0, Math.PI * 2);
          ctx.arc(en.x + 5, y - 6, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#4c1d95';
          ctx.fillRect(en.x - 10, y - 26, 20 * Math.min(1, en.hp / 4), 3);
        }

        for (const sh of shots) {
          ctx.fillStyle = '#86efac';
          ctx.shadowColor = '#22c55e';
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(sh.x, laneY(sh.lane), 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        for (const s of suns) {
          ctx.fillStyle = '#fde047';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.arc(s.x, s.y, 14 + Math.sin(elapsed * 6) * 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.35);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 15px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(f.text, f.x, f.y);
        }
        ctx.globalAlpha = 1;

        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#14532d';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Energy: ${energy} Score: ${score} Wave: ${wave}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.75)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('BLOOM BATTLE', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Pick SUNFLOWER/PEA (1/2) · click lawn to plant · tap ☀ orbs · stop the swarm', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.78)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? (score >= 500 && wave >= 8 ? `Garden Saved — ${score}` : `Overrun — ${score}`) : 'Paused', W / 2, H / 2 - 8);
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
        canvas.removeEventListener('pointerdown', onDown);
        window.removeEventListener('keydown', key);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (!started) { if (action === 'jump') started = true; return; }
        if (ended) { if (action === 'jump') reset(); return; }
        if (action === 'left') selected = 'sun';
        else if (action === 'right') selected = 'pea';
        else if (action === 'jump') selected = null;
      }
    };
  }
};
export default engine;
