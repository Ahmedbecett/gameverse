import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Blaster Bay — original GameVerse Studio side-shooter.
   Hold to charge, release to blast incoming drones; three lives.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Drone = { x: number; y: number; hp: number; vy: number; vx: number; kind: 'normal' | 'tank' };
type Shot = { x: number; y: number; vx: number; power: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let shipY = H / 2, targetY = H / 2;
    let drones: Drone[] = [];
    let shots: Shot[] = [];
    let charge = 0, charging = false;
    let score = 0, best = bestScore.get('blaster-bay');
    let lives = 3, wave = 1, spawnT = 1;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const reset = () => {
      shipY = H / 2; targetY = H / 2;
      drones = []; shots = [];
      charge = 0; charging = false;
      score = 0; lives = 3; wave = 1; spawnT = 1;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0;
      particles = []; floats = [];
      hooks.onScore(0);
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 55 + (i % 4) * 40;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 160) particles.splice(0, particles.length - 160);
    };

    const fire = () => {
      if (charge < 8 || ended || paused || !started) {
        charge = 0;
        return;
      }
      const power = 1 + Math.floor(charge / 35);
      shots.push({ x: 90, y: shipY, vx: 520, power });
      audio.beep(400 + power * 120, 0.08, 'square', 0.05, 700);
      charge = 0;
      charging = false;
    };

    const hitShip = () => {
      lives--;
      shake = 14;
      burst(70, shipY, '#f43f5e', 24);
      audio.chord([300, 220, 140], 0.18, 'sawtooth', 0.05);
      if (lives <= 0) {
        ended = true;
        if (score > best) { best = score; bestScore.submit('blaster-bay', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
      } else {
        hooks.onScore(score);
      }
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      if (ended) { if (down && (e.key === ' ' || e.key === 'Enter')) reset(); return; }
      if (!started) { if (down && (e.key === ' ' || e.key === 'Enter')) { started = true; return; } }
      if (down && (e.key === 'p' || e.key === 'P')) { paused = !paused; return; }
      if (e.key === 'ArrowUp' || e.key === 'w') targetY = Math.max(30, targetY - (down ? 30 : 0));
      if (e.key === 'ArrowDown' || e.key === 's') targetY = Math.min(H - 30, targetY + (down ? 30 : 0));
      if (e.key === ' ' || e.key === 'Enter') {
        if (down) { charging = true; e.preventDefault?.(); }
        else fire();
      }
    };
    let holdTimer: ReturnType<typeof setInterval> | null = null;
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      targetY = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      charging = true;
      holdTimer = setInterval(() => { /* charge accumulates in loop */ }, 50);
    };
    const onUp = () => {
      if (charging) fire();
      if (holdTimer) { clearInterval(holdTimer); holdTimer = null; }
    };
    const onMove = (e: PointerEvent) => {
      if (ended || paused || !started) return;
      const rect = canvas.getBoundingClientRect();
      targetY = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointermove', onMove);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        wave = 1 + Math.floor(elapsed / 15);
        shake = Math.max(0, shake - dt * 16);
        shipY += (targetY - shipY) * Math.min(1, dt * 10);
        if (charging) charge = Math.min(100, charge + dt * 55);

        spawnT -= dt;
        if (spawnT <= 0) {
          const tank = wave > 2 && Math.random() < 0.25;
          drones.push({
            x: W + 30,
            y: 50 + Math.random() * (H - 100),
            hp: tank ? 3 + Math.floor(wave / 3) : 1 + Math.floor(wave / 4),
            vy: (Math.random() - 0.5) * 40,
            vx: -(70 + Math.random() * 50 + wave * 6),
            kind: tank ? 'tank' : 'normal'
          });
          spawnT = Math.max(0.45, 1.3 - wave * 0.08);
        }

        for (const s of shots) {
          s.x += s.vx * dt;
          for (const d of drones) {
            if (d.hp <= 0) continue;
            if (Math.abs(s.x - d.x) < 22 && Math.abs(s.y - d.y) < 22) {
              d.hp -= s.power;
              s.x = W + 99;
              if (d.hp <= 0) {
                const pts = d.kind === 'tank' ? 40 : 15;
                score += pts;
                burst(d.x, d.y, d.kind === 'tank' ? '#a855f7' : '#22d3ee', 14);
                audio.beep(d.kind === 'tank' ? 320 : 520, 0.07, 'triangle', 0.045);
                floats.push({ x: d.x, y: d.y, text: `+${pts}`, life: 0.6, col: '#fde047' });
                hooks.onScore(score);
              } else {
                audio.beep(380, 0.04, 'square', 0.03);
              }
              break;
            }
          }
        }
        shots = shots.filter((s) => s.x < W + 40);

        for (const d of drones) {
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          if (d.y < 30 || d.y > H - 30) d.vy *= -1;
          if (d.x < 70 && d.hp > 0) {
            d.hp = 0;
            hitShip();
            if (ended) break;
          }
        }
        drones = drones.filter((d) => d.hp > 0 && d.x > -40);

        score += Math.floor(dt * 3);
        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 34 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, W, H);
        bg.addColorStop(0, '#041018');
        bg.addColorStop(1, '#0c1a2e');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        // stars
        ctx.fillStyle = 'rgba(226,232,240,.5)';
        for (let i = 0; i < 40; i++) {
          const sx = ((i * 97 + elapsed * 30) % W);
          const sy = (i * 53) % H;
          ctx.fillRect(sx, sy, 1.5, 1.5);
        }

        for (const s of shots) {
          ctx.fillStyle = '#fde047';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 12;
          ctx.fillRect(s.x - 8, s.y - 3, 16, 6);
          ctx.shadowBlur = 0;
        }

        for (const d of drones) {
          const col = d.kind === 'tank' ? '#a855f7' : '#22d3ee';
          ctx.fillStyle = col;
          ctx.shadowColor = col;
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.moveTo(d.x - 16, d.y);
          ctx.lineTo(d.x + 10, d.y - 12);
          ctx.lineTo(d.x + 16, d.y);
          ctx.lineTo(d.x + 10, d.y + 12);
          ctx.closePath();
          ctx.fill();
          ctx.shadowBlur = 0;
          // hp pips for tanks
          if (d.kind === 'tank') {
            for (let i = 0; i < d.hp; i++) {
              ctx.fillStyle = '#fde047';
              ctx.fillRect(d.x - 8 + i * 7, d.y - 20, 5, 4);
            }
          }
        }

        // ship
        ctx.fillStyle = '#34d399';
        ctx.shadowColor = '#34d399';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(78, shipY);
        ctx.lineTo(52, shipY - 16);
        ctx.lineTo(52, shipY + 16);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;

        // charge ring
        if (charge > 0) {
          ctx.strokeStyle = charge > 70 ? '#f43f5e' : '#22d3ee';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(64, shipY, 24, -Math.PI / 2, -Math.PI / 2 + (charge / 100) * Math.PI * 2);
          ctx.stroke();
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.6);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 16px system-ui, sans-serif';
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
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#0c1a2e';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Lives: ${lives} Charge: ${Math.floor(charge)}`, 20, 30);
        ctx.fillStyle = '#34d399';
        ctx.fillRect(52, shipY - 14, 26, 28);
        for (const d of drones) {
          ctx.fillStyle = d.kind === 'tank' ? '#a855f7' : '#22d3ee';
          ctx.beginPath(); ctx.arc(d.x, d.y, 12, 0, Math.PI * 2); ctx.fill();
        }
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('BLASTER BAY', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Hold space / press to charge · release to blast · aim with mouse', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Bay Breached — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `Wave ${wave} · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        stoppedCleanup();
        loop.stop();
        window.removeEventListener('keydown', key);
        window.removeEventListener('keyup', key);
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointerup', onUp);
        canvas.removeEventListener('pointermove', onMove);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (action === 'jump') {
          if (down) {
            if (!started) started = true;
            else if (ended) reset();
            else charging = true;
          } else {
            if (charging) fire();
          }
        }
      }
    };

    function stoppedCleanup() {
      if (holdTimer) { clearInterval(holdTimer); holdTimer = null; }
    }
  }
};
export default engine;
