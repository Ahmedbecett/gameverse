import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Zombie Block — original GameVerse Studio lane survival shooter.
   Auto-fire pulse, tap lanes to reposition, upgrade between waves, endless hordes.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Zombie = { lane: number; x: number; hp: number; maxHp: number; speed: number; alive: boolean };
type Bullet = { lane: number; x: number; dmg: number; alive: boolean };

const LANES = 4;
const LANE_H = 70;
const OY = 90;

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let playerLane = 1;
    let zombies: Zombie[] = [];
    let bullets: Bullet[] = [];
    let wave = 0, toSpawn = 0, spawnT = 0, betweenT = 3;
    let score = 0, best = bestScore.get('zombie-block');
    let hp = 5, maxHp = 5, fireCd = 0, fireRate = 0.35, dmg = 1;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, hurtT = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const laneY = (l: number) => OY + l * LANE_H + LANE_H / 2;
    const PLAYER_X = 100;
    const GATE_X = W - 60;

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
      playerLane = 1;
      zombies = []; bullets = [];
      wave = 0; toSpawn = 0; spawnT = 0; betweenT = 3;
      score = 0; hp = 5; maxHp = 5; fireCd = 0; fireRate = 0.35; dmg = 1;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; hurtT = 0;
      particles = [];
      hooks.onScore(0);
    };

    const die = () => {
      ended = true;
      audio.chord([300, 220, 140], 0.22, 'sawtooth', 0.05);
      if (score > best) { best = score; bestScore.submit('zombie-block', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const nextWave = () => {
      wave++;
      toSpawn = 5 + wave * 3;
      spawnT = 0.4;
      betweenT = 0;
      // upgrade choice every 2 waves
      if (wave % 2 === 0) {
        const r = wave % 4;
        if (r === 0) { maxHp++; hp = maxHp; }
        else if (r === 2) fireRate = Math.max(0.12, fireRate - 0.04);
        else dmg++;
        audio.chord([440, 554, 659], 0.1, 'triangle', 0.045);
      }
      audio.beep(280, 0.12, 'square', 0.04, 420);
      hooks.onScore(score);
    };

    const move = (d: number) => {
      if (!started || paused || ended) return;
      const nl = Math.max(0, Math.min(LANES - 1, playerLane + d));
      if (nl !== playerLane) {
        playerLane = nl;
        audio.beep(420, 0.04, 'triangle', 0.03);
      }
    };

    const onPointer = (e: PointerEvent) => {
      if (e.type !== 'pointerdown') return;
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      const py = ((e.clientY - rect.top) * H) / (rect.height || H);
      const l = Math.floor((py - OY) / LANE_H);
      if (l >= 0 && l < LANES) {
        if (l === playerLane) {
          // tap own lane = manual fire
          bullets.push({ lane: playerLane, x: PLAYER_X, dmg: dmg * 2, alive: true });
          audio.beep(600, 0.05, 'square', 0.04);
        } else {
          playerLane = l;
          audio.beep(420, 0.04, 'triangle', 0.03);
        }
      }
    };
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === 'ArrowUp' || e.key === 'w') move(-1);
      if (e.key === 'ArrowDown' || e.key === 's') move(1);
      if (e.key === ' ' || e.key === 'Enter') {
        bullets.push({ lane: playerLane, x: PLAYER_X, dmg: dmg * 2, alive: true });
        audio.beep(600, 0.05, 'square', 0.04);
        e.preventDefault?.();
      }
    };
    canvas.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (hurtT > 0) hurtT -= dt;

        if (toSpawn > 0) {
          spawnT -= dt;
          if (spawnT <= 0) {
            const lane = (Math.random() * LANES) | 0;
            const hpMul = 1 + wave * 0.35;
            zombies.push({
              lane,
              x: W + 20,
              hp: Math.ceil(2 * hpMul),
              maxHp: Math.ceil(2 * hpMul),
              speed: 40 + wave * 5 + Math.random() * 20,
              alive: true
            });
            toSpawn--;
            spawnT = Math.max(0.2, 0.55 - wave * 0.015);
          }
        } else if (zombies.length === 0) {
          betweenT -= dt;
          if (betweenT <= 0) nextWave();
        }

        // auto fire
        fireCd -= dt;
        if (fireCd <= 0) {
          fireCd = fireRate;
          bullets.push({ lane: playerLane, x: PLAYER_X, dmg, alive: true });
          audio.beep(500, 0.03, 'square', 0.02);
        }

        for (const b of bullets) {
          if (!b.alive) continue;
          b.x += 480 * dt;
          if (b.x > W + 20) { b.alive = false; continue; }
          for (const z of zombies) {
            if (!z.alive || z.lane !== b.lane) continue;
            if (Math.abs(z.x - b.x) < 22) {
              z.hp -= b.dmg;
              b.alive = false;
              if (z.hp <= 0) {
                z.alive = false;
                score += 10 + wave;
                burst(z.x, laneY(z.lane), '#a855f7', 12);
                audio.beep(560 + Math.random() * 120, 0.05, 'triangle', 0.04);
              } else {
                burst(b.x, laneY(b.lane), '#fde047', 4);
              }
              hooks.onScore(score);
              break;
            }
          }
        }

        for (const z of zombies) {
          if (!z.alive) continue;
          z.x -= z.speed * dt;
          if (z.x <= PLAYER_X + 24) {
            z.alive = false;
            hp--;
            hurtT = 0.3;
            shake = 10;
            burst(PLAYER_X, laneY(z.lane), '#f43f5e', 16);
            audio.beep(140, 0.14, 'sawtooth', 0.05, 80);
            hooks.onScore(score);
            if (hp <= 0) die();
          }
        }

        zombies = zombies.filter((z) => z.alive);
        bullets = bullets.filter((b) => b.alive);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0a0814');
        bg.addColorStop(1, '#14102a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (let l = 0; l < LANES; l++) {
          const y = OY + l * LANE_H;
          ctx.fillStyle = l % 2 === 0 ? 'rgba(30,41,59,.7)' : 'rgba(15,23,42,.7)';
          ctx.fillRect(30, y, W - 60, LANE_H - 4);
          ctx.strokeStyle = 'rgba(148,163,184,.2)';
          ctx.strokeRect(30, y, W - 60, LANE_H - 4);
        }

        // gate
        ctx.fillStyle = 'rgba(244,63,94,.3)';
        ctx.fillRect(GATE_X, OY - 10, 6, LANES * LANE_H);
        ctx.fillStyle = '#f43f5e';
        ctx.shadowColor = '#f43f5e';
        ctx.shadowBlur = 10;
        ctx.fillRect(GATE_X, OY - 10, 3, LANES * LANE_H);
        ctx.shadowBlur = 0;

        // player
        const py = laneY(playerLane);
        ctx.fillStyle = hurtT > 0 ? '#f43f5e' : '#22d3ee';
        ctx.shadowColor = hurtT > 0 ? '#f43f5e' : '#22d3ee';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(PLAYER_X - 20, py - 18, 40, 36, 6) : ctx.rect(PLAYER_X - 20, py - 18, 40, 36);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fde047';
        ctx.fillRect(PLAYER_X + 8, py - 6, 16, 12);

        for (const z of zombies) {
          const zy = laneY(z.lane);
          ctx.fillStyle = '#4ade80';
          ctx.shadowColor = '#22c55e';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(z.x - 16, zy - 18, 32, 36, 6) : ctx.rect(z.x - 16, zy - 18, 32, 36);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#052e16';
          ctx.beginPath(); ctx.arc(z.x - 5, zy - 6, 3, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(z.x + 5, zy - 6, 3, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(15,23,42,.8)';
          ctx.fillRect(z.x - 16, zy - 26, 32, 4);
          ctx.fillStyle = z.hp / z.maxHp > 0.4 ? '#34d399' : '#f43f5e';
          ctx.fillRect(z.x - 16, zy - 26, 32 * Math.max(0, z.hp / z.maxHp), 4);
        }

        for (const b of bullets) {
          if (!b.alive) continue;
          ctx.fillStyle = '#fde047';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 8;
          ctx.beginPath(); ctx.arc(b.x, laneY(b.lane), 5, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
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
        ctx.fillText(`WAVE ${wave}${toSpawn > 0 ? ` (${toSpawn})` : betweenT > 0 ? ` · ${Math.ceil(betweenT)}s` : ''}`, W / 2, 30);
        ctx.textAlign = 'right';
        ctx.fillStyle = hp <= 2 ? '#f43f5e' : '#94a3b8';
        ctx.fillText(`♥ ${hp}/${maxHp} · DMG ${dmg}`, W - 16, 30);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#14102a';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} HP: ${hp} Wave: ${wave}`, 20, 30);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(PLAYER_X - 16, laneY(playerLane) - 14, 32, 28);
        ctx.fillStyle = '#4ade80';
        for (const z of zombies) ctx.fillRect(z.x - 12, laneY(z.lane) - 14, 24, 28);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('ZOMBIE BLOCK', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('↑ ↓ or tap lane to move · Space / tap own lane to blast', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Overrun — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `Survived ${wave} waves · Space / Restart` : 'Press P or Pause to resume', W / 2, H / 2 + 26);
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
        if (!down) return;
        if (action === 'left') move(-1);
        if (action === 'right') move(1);
        if (action === 'jump') { if (!started) started = true; else bullets.push({ lane: playerLane, x: PLAYER_X, dmg: dmg * 2, alive: true }); }
      }
    };
  }
};
export default engine;
