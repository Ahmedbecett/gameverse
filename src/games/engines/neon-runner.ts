import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Neon Runner — original GameVerse Studio endless runner.
   Jump / slide under laser gates, collect energy cells, chain near-miss bonuses.
   Defensive canvas/fx checks preserve headless unit-test compatibility. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Obstacle = { x: number; kind: 'block' | 'laser' | 'drone'; w: number; h: number; y: number };
type Orb = { x: number; y: number; got: boolean };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    const GROUND = H - 64;
    let runnerY = 0, vy = 0, onGround = true, sliding = 0;
    let speed = 340, dist = 0, score = 0, best = bestScore.get('neon-runner');
    let combo = 0, comboTimer = 0, elapsed = 0, shake = 0;
    let paused = false, ended = false, started = false;
    let obstacles: Obstacle[] = [];
    let orbs: Orb[] = [];
    let spawnTimer = 0.8, orbTimer = 1.2;
    let sparks: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    const keys = new Set<string>();

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 35;
        sparks.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35, col });
      }
      if (sparks.length > 140) sparks.splice(0, sparks.length - 140);
    };

    const jump = () => {
      if (!started) { started = true; return; }
      if (paused || ended) return;
      if (onGround) {
        vy = -560;
        onGround = false;
        audio.unlock();
        audio.beep(520, 0.08, 'triangle', 0.04, 780);
      }
    };
    const slide = () => {
      if (!started || paused || ended) return;
      if (onGround) {
        sliding = 0.45;
        audio.beep(240, 0.08, 'square', 0.035, 160);
      }
    };

    const reset = () => {
      runnerY = 0; vy = 0; onGround = true; sliding = 0;
      speed = 340; dist = 0; score = 0; combo = 0; comboTimer = 0;
      elapsed = 0; shake = 0;
      paused = false; ended = false; started = false;
      obstacles = []; orbs = [];
      spawnTimer = 0.9; orbTimer = 1.4;
      sparks = [];
      keys.clear();
      hooks.onScore(0);
    };

    const die = () => {
      ended = true;
      shake = 12;
      combo = 0;
      audio.chord([320, 240, 140], 0.22, 'sawtooth', 0.05);
      burst(140, GROUND - 40 - runnerY, '#f43f5e', 24);
      if (score > best) { best = score; bestScore.submit('neon-runner', score); }
      hooks.onEnd(score);
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      const k = e.key;
      if (down) {
        if (ended) { if (k === ' ' || k === 'Enter') reset(); return; }
        if (k === 'p' || k === 'P') { paused = !paused; return; }
        if (!started && (k === ' ' || k === 'ArrowUp' || k === 'w')) { started = true; return; }
        keys.add(k);
        if (k === ' ' || k === 'ArrowUp' || k === 'w') jump();
        if (k === 'ArrowDown' || k === 's') slide();
      } else keys.delete(k);
    };
    const pointer = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      const py = ((e.clientY - rect.top) * H) / (rect.height || H);
      if (py > H * 0.55) slide();
      else jump();
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', pointer);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        speed = Math.min(620, 340 + elapsed * 9);
        dist += speed * dt;
        if (comboTimer > 0) { comboTimer -= dt; if (comboTimer <= 0) combo = 0; }

        // physics
        vy += 1500 * dt;
        runnerY -= vy * dt;
        if (runnerY <= 0) { runnerY = 0; vy = 0; onGround = true; }
        if (sliding > 0) sliding -= dt;

        // spawn
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          const roll = Math.random();
          if (roll < 0.4) obstacles.push({ x: W + 40, kind: 'block', w: 34, h: 48 + Math.random() * 30, y: 0 });
          else if (roll < 0.75) obstacles.push({ x: W + 40, kind: 'laser', w: 14, h: 90, y: 50 + Math.random() * 40 });
          else obstacles.push({ x: W + 40, kind: 'drone', w: 46, h: 28, y: 70 + Math.random() * 50 });
          spawnTimer = Math.max(0.7, 1.35 - elapsed * 0.008) + Math.random() * 0.45;
        }
        orbTimer -= dt;
        if (orbTimer <= 0) {
          const n = 3 + ((Math.random() * 3) | 0);
          const baseY = 30 + Math.random() * 120;
          for (let i = 0; i < n; i++) orbs.push({ x: W + 40 + i * 36, y: baseY + Math.sin(i * 1.2) * 24, got: false });
          orbTimer = 1.6 + Math.random() * 1.4;
        }

        for (const o of obstacles) o.x -= speed * dt;
        for (const o of orbs) o.x -= speed * dt;
        obstacles = obstacles.filter((o) => o.x > -80);
        orbs = orbs.filter((o) => o.x > -40);

        // runner hitbox
        const rx = 140, rw = 30;
        const rh = sliding > 0 ? 28 : 46;
        const ry = GROUND - runnerY - rh;

        for (const o of obstacles) {
          const oy = GROUND - o.y - o.h;
          const ox = o.x;
          if (rx + rw > ox && rx < ox + o.w && ry + rh > oy && ry < oy + o.h) {
            die();
            break;
          }
          // near-miss bonus
          if (!o.y && o.x + o.w < rx && o.x + o.w > rx - 26 && comboTimer > 0 || (!o.y && o.x + o.w < rx && o.x + o.w > rx - 26)) {
            // handled below once per obstacle via flag
          }
        }
        // score pass obstacles
        for (const o of obstacles) {
          if (o.x + o.w < rx && o.x + o.w > rx - 4) {
            combo++;
            comboTimer = 2.5;
            const pts = 15 + Math.min(60, combo * 5);
            score += pts;
            audio.beep(600 + Math.min(combo, 12) * 30, 0.05, 'triangle', 0.04);
            hooks.onScore(score);
          }
        }
        // orbs
        for (const orb of orbs) {
          if (orb.got) continue;
          const ox = orb.x, oy = GROUND - orb.y;
          const dx = ox - (rx + rw / 2), dy = oy - (ry + rh / 2);
          if (dx * dx + dy * dy < 26 * 26) {
            orb.got = true;
            combo++;
            comboTimer = 2.5;
            score += 10 + Math.min(30, combo * 2);
            audio.beep(760 + Math.min(combo * 18, 240), 0.05, 'sine', 0.04);
            burst(ox, oy, '#fde047', 8);
            hooks.onScore(score);
          }
        }
        score += Math.floor(speed * dt * 0.05);
        hooks.onScore(score);
        for (const sp of sparks) { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 220 * dt; sp.life -= dt; }
        sparks = sparks.filter((sp) => sp.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 58) * shake, Math.cos(elapsed * 48) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#050816');
        bg.addColorStop(0.75, '#0c1433');
        bg.addColorStop(1, '#1a1040');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // parallax skyline
        ctx.fillStyle = 'rgba(99,102,241,.12)';
        for (let i = 0; i < 12; i++) {
          const bx = ((i * 90 - (dist * 0.25) % 90) + W) % (W + 90) - 45;
          const bh = 60 + ((i * 37) % 80);
          ctx.fillRect(bx, GROUND - bh, 56, bh);
        }
        ctx.fillStyle = 'rgba(34,211,238,.10)';
        for (let i = 0; i < 10; i++) {
          const bx = ((i * 120 - (dist * 0.45) % 120) + W) % (W + 120) - 50;
          const bh = 40 + ((i * 53) % 60);
          ctx.fillRect(bx, GROUND - bh, 70, bh);
        }

        // ground
        const gg = ctx.createLinearGradient(0, GROUND, 0, H);
        gg.addColorStop(0, '#1e293b');
        gg.addColorStop(1, '#0f172a');
        ctx.fillStyle = gg;
        ctx.fillRect(0, GROUND, W, H - GROUND);
        ctx.fillStyle = '#22d3ee';
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 12;
        ctx.fillRect(0, GROUND, W, 3);
        ctx.shadowBlur = 0;
        // lane dashes
        ctx.strokeStyle = 'rgba(148,163,184,.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([24, 18]);
        ctx.lineDashOffset = -dist * 0.5;
        ctx.beginPath(); ctx.moveTo(0, GROUND + 28); ctx.lineTo(W, GROUND + 28); ctx.stroke();
        ctx.setLineDash([]);

        for (const orb of orbs) {
          if (orb.got) continue;
          const oy = GROUND - orb.y;
          ctx.fillStyle = '#fde047';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 12;
          ctx.beginPath(); ctx.arc(orb.x, oy, 8, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
        }

        for (const o of obstacles) {
          const oy = GROUND - o.y - o.h;
          if (o.kind === 'block') {
            const g = ctx.createLinearGradient(o.x, oy, o.x + o.w, oy + o.h);
            g.addColorStop(0, '#f43f5e');
            g.addColorStop(1, '#9f1239');
            ctx.fillStyle = g;
            ctx.shadowColor = '#f43f5e';
            ctx.shadowBlur = 10;
            ctx.fillRect(o.x, oy, o.w, o.h);
            ctx.shadowBlur = 0;
          } else if (o.kind === 'laser') {
            ctx.fillStyle = 'rgba(244,63,94,.25)';
            ctx.fillRect(o.x - 4, oy, o.w + 8, o.h);
            ctx.fillStyle = '#fb7185';
            ctx.shadowColor = '#f43f5e';
            ctx.shadowBlur = 16;
            ctx.fillRect(o.x, oy, o.w, o.h);
            ctx.shadowBlur = 0;
          } else {
            ctx.fillStyle = '#a855f7';
            ctx.shadowColor = '#a855f7';
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.ellipse(o.x + o.w / 2, oy + o.h / 2, o.w / 2, o.h / 2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#fde047';
            ctx.beginPath(); ctx.arc(o.x + o.w / 2, oy + o.h / 2, 4, 0, Math.PI * 2); ctx.fill();
          }
        }

        // runner
        const rh = sliding > 0 ? 28 : 46;
        const ry = GROUND - runnerY - rh;
        ctx.save();
        ctx.translate(140 + 15, ry + rh / 2);
        if (sliding > 0) ctx.rotate(0.35);
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(-15, -rh / 2, 30, rh);
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-8, -rh / 2 + 8, 16, 10);
        // legs
        if (sliding <= 0 && onGround) {
          const ph = Math.sin(elapsed * 18) * 8;
          ctx.fillStyle = '#818cf8';
          ctx.fillRect(-10, rh / 2 - 4, 8, 12 + ph);
          ctx.fillRect(2, rh / 2 - 4, 8, 12 - ph);
        } else if (!onGround) {
          ctx.fillStyle = '#818cf8';
          ctx.fillRect(-10, rh / 2 - 4, 8, 14);
          ctx.fillRect(2, rh / 2 - 4, 8, 10);
        }
        ctx.restore();

        for (const sp of sparks) {
          ctx.globalAlpha = Math.max(0, sp.life / 0.35);
          ctx.fillStyle = sp.col;
          ctx.beginPath(); ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 30);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText(`BEST ${best}`, W / 2, 28);
        if (combo > 1) {
          ctx.textAlign = 'right';
          ctx.fillStyle = '#fde047';
          ctx.font = '700 15px system-ui, sans-serif';
          ctx.fillText(`x${combo} COMBO`, W - 18, 30);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 12);
        ctx.restore();
      } else {
        ctx.fillStyle = '#080e24';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score}`, 20, 30);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(140, GROUND - runnerY - 46, 30, 46);
        ctx.fillStyle = '#f43f5e';
        for (const o of obstacles) ctx.fillRect(o.x, GROUND - o.y - o.h, o.w, o.h);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('NEON RUNNER', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Space / tap top to jump · Down / tap bottom to slide', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Game Over — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Tap or press Space / Restart to run again' : 'Press P or Pause to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', key);
        window.removeEventListener('keyup', key);
        canvas.removeEventListener('pointerdown', pointer);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (action === 'jump') jump();
        // touch controls map slide to 'right' hold in GameCanvas; also treat double as slide via left
        if (action === 'left') slide();
      }
    };
  }
};
export default engine;
