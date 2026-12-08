import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Neon Racer — original GameVerse Studio lane racer.
   Switch lanes, drift under barriers, boost through rings.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Obstacle = { lane: number; z: number; kind: 'barrier' | 'car' | 'ring' };

const LANES = 3;

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let lane = 1, laneX = 0;
    let obstacles: Obstacle[] = [];
    let score = 0, best = bestScore.get('neon-racer');
    let lives = 3, speed = 0.45, dist = 0, rings = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, invuln = 0, boost = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];
    const keys = new Set<string>();

    const lanePos = (ln: number) => W / 2 + (ln - 1) * 110;

    const reset = () => {
      lane = 1; laneX = lanePos(1);
      obstacles = [];
      score = 0; lives = 3; speed = 0.45; dist = 0; rings = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; invuln = 0; boost = 0;
      particles = []; floats = []; keys.clear();
      hooks.onScore(0);
      for (let i = 0; i < 6; i++) spawn(-i * 0.18);
    };

    const spawn = (z = -0.1) => {
      const ln = (Math.random() * LANES) | 0;
      const roll = Math.random();
      const kind: Obstacle['kind'] = roll < 0.4 ? 'barrier' : roll < 0.72 ? 'car' : 'ring';
      obstacles.push({ lane: ln, z, kind });
      // sometimes a second lane hazard
      if (kind !== 'ring' && Math.random() < 0.35) {
        const ln2 = (ln + 1 + ((Math.random() * (LANES - 1)) | 0)) % LANES;
        if (ln2 !== ln) obstacles.push({ lane: ln2, z, kind: Math.random() < 0.5 ? 'barrier' : 'car' });
      }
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
      invuln = 1.2;
      shake = 14;
      burst(laneX, H - 80, '#f43f5e', 20);
      audio.chord([300, 220, 150], 0.16, 'sawtooth', 0.05);
      if (lives <= 0) {
        ended = true;
        if (score > best) { best = score; bestScore.submit('neon-racer', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
      } else hooks.onScore(score);
    };

    const moveLane = (d: number) => {
      if (ended || paused || !started) return;
      const next = Math.max(0, Math.min(LANES - 1, lane + d));
      if (next !== lane) {
        lane = next;
        audio.beep(500 + lane * 60, 0.05, 'sine', 0.035);
      }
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
        if (k === 'ArrowLeft' || k === 'a') moveLane(-1);
        if (k === 'ArrowRight' || k === 'd') moveLane(1);
        if (k === ' ') e.preventDefault?.();
      } else keys.delete(k);
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      const rect = canvas.getBoundingClientRect();
      const rel = (e.clientX - rect.left) / (rect.width || rect.width);
      if (rel < 0.4) moveLane(-1);
      else if (rel > 0.6) moveLane(1);
      else moveLane(lane < 1 ? 1 : lane > 1 ? -1 : 1);
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', onDown);

    const loop = rafLoop((dt) => {
      laneX += (lanePos(lane) - laneX) * Math.min(1, dt * 14);
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        invuln = Math.max(0, invuln - dt);
        boost = Math.max(0, boost - dt);
        const effSpeed = speed + boost * 0.35;
        dist += effSpeed * dt * 100;
        score += Math.floor(effSpeed * dt * 40);
        speed = Math.min(0.9, 0.45 + dist * 0.00004);

        for (const o of obstacles) o.z += effSpeed * dt;

        for (const o of obstacles) {
          if (o.z >= 0.92 && o.z <= 1.05) {
            // at player line
            if (o.lane === lane) {
              if (o.kind === 'ring') {
                o.z = 2; // consumed
                rings++;
                score += 50;
                boost = Math.min(2, boost + 0.6);
                burst(laneX, H - 80, '#fde047', 14);
                audio.beep(980, 0.07, 'triangle', 0.05);
                floats.push({ x: laneX, y: H - 120, text: 'RING +50', life: 0.7, col: '#fde047' });
                hooks.onScore(score);
              } else {
                o.z = 2;
                hurt();
                if (ended) break;
              }
            }
          }
        }
        obstacles = obstacles.filter((o) => o.z < 1.2);

        // spawn ahead
        if (obstacles.length < 8 || Math.random() < dt * 2) {
          const minZ = Math.min(...obstacles.map((o) => o.z), 0);
          if (minZ > -0.35) spawn(-0.12 - Math.random() * 0.1);
        }

        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 34 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        // sky + road
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#0f0520');
        sky.addColorStop(0.4, '#1e1b4b');
        sky.addColorStop(1, '#312e81');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);
        // horizon glow
        ctx.fillStyle = 'rgba(168,85,247,.35)';
        ctx.beginPath();
        ctx.ellipse(W / 2, H * 0.38, 220, 40, 0, 0, Math.PI * 2);
        ctx.fill();

        // road trapezoid
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(W / 2 - 60, H * 0.38);
        ctx.lineTo(W / 2 + 60, H * 0.38);
        ctx.lineTo(W - 40, H);
        ctx.lineTo(40, H);
        ctx.closePath();
        ctx.fill();
        // lane markers
        ctx.strokeStyle = 'rgba(56,189,248,.5)';
        ctx.lineWidth = 3;
        ctx.setLineDash([18, 22]);
        ctx.lineDashOffset = (dist * 2) % 40;
        for (const ln of [0.5, 1.5]) {
          const xTop = W / 2 + (ln - 1) * 40;
          const xBot = W / 2 + (ln - 1) * 140;
          ctx.beginPath();
          ctx.moveTo(xTop, H * 0.38);
          ctx.lineTo(xBot, H);
          ctx.stroke();
        }
        ctx.setLineDash([]);

        // obstacles sorted far → near
        const sorted = [...obstacles].sort((a, b) => a.z - b.z);
        for (const o of sorted) {
          if (o.z < -0.05 || o.z > 1.1) continue;
          const t = Math.max(0, o.z);
          const scale = 0.25 + t * 0.9;
          const x = W / 2 + (o.lane - 1) * (40 + t * 110);
          const y = H * 0.4 + t * (H * 0.55);
          if (o.kind === 'ring') {
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 6 * scale;
            ctx.shadowColor = '#facc15';
            ctx.shadowBlur = 16 * scale;
            ctx.beginPath();
            ctx.arc(x, y - 30 * scale, 28 * scale, 0, Math.PI * 2);
            ctx.stroke();
            ctx.shadowBlur = 0;
          } else if (o.kind === 'barrier') {
            ctx.fillStyle = '#f43f5e';
            ctx.shadowColor = '#fb7185';
            ctx.shadowBlur = 10;
            ctx.fillRect(x - 30 * scale, y - 20 * scale, 60 * scale, 24 * scale);
            ctx.fillStyle = '#fff';
            for (let i = 0; i < 3; i++) {
              ctx.fillRect(x - 24 * scale + i * 18 * scale, y - 16 * scale, 8 * scale, 16 * scale);
            }
            ctx.shadowBlur = 0;
          } else {
            ctx.fillStyle = '#22d3ee';
            ctx.shadowColor = '#67e8f9';
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.roundRect?.(x - 24 * scale, y - 36 * scale, 48 * scale, 40 * scale, 8 * scale);
            ctx.fill();
            ctx.fillStyle = '#083344';
            ctx.fillRect(x - 14 * scale, y - 28 * scale, 28 * scale, 12 * scale);
            ctx.shadowBlur = 0;
          }
        }

        // player car
        if (invuln <= 0 || Math.floor(elapsed * 12) % 2 === 0) {
          const py = H - 78;
          ctx.fillStyle = boost > 0 ? '#fde047' : '#a855f7';
          ctx.shadowColor = boost > 0 ? '#facc15' : '#c084fc';
          ctx.shadowBlur = 20;
          ctx.beginPath();
          ctx.roundRect?.(laneX - 28, py - 20, 56, 44, 10);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(laneX - 16, py - 12, 32, 14);
          // lights
          ctx.fillStyle = '#fde68a';
          ctx.beginPath();
          ctx.arc(laneX - 16, py + 18, 4, 0, Math.PI * 2);
          ctx.arc(laneX + 16, py + 18, 4, 0, Math.PI * 2);
          ctx.fill();
          // exhaust
          if (started && !ended) {
            ctx.fillStyle = boost > 0 ? '#f59e0b' : '#22d3ee';
            ctx.beginPath();
            ctx.ellipse(laneX, py + 28, 8, 10 + Math.random() * 6, 0, 0, Math.PI * 2);
            ctx.fill();
          }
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

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = boost > 0 ? '#fde047' : '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`RINGS ${rings} · ${Math.floor(dist)}m`, W / 2, 32);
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
        ctx.fillStyle = '#1e1b4b';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Lives: ${lives} Rings: ${rings}`, 20, 30);
        ctx.fillStyle = '#a855f7';
        ctx.fillRect(laneX - 24, H - 90, 48, 36);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('NEON RACER', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('A/D or tap sides to switch lanes · dodge barriers · hit ★ rings for boost', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Wrecked — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${rings} rings · ${Math.floor(dist)}m · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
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
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (!started) { if (action === 'jump') started = true; return; }
        if (ended) { if (action === 'jump') reset(); return; }
        if (action === 'left') moveLane(-1);
        else if (action === 'right') moveLane(1);
      }
    };
  }
};
export default engine;
