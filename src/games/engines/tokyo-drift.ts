import { setupCanvas, rafLoop, W, H, type EngineModule, type EngineHandle } from '../engine-types';
import { audio, bestScore, rr, glowText, plainText, Particles, overlayPanel, CREDIT } from '../fx';

/* Tokyo Drift Neon — Original Arcade Drift Racer by GameVerse Studio (Ahmed Becetti).
   Top-down 2D slip-angle drift physics on a neon Tokyo midnight circuit:
   tire smoke & glowing skid ribbons, drift-angle combo multiplier, apex checkpoints,
   rechargeable NOS turbo boost, and lap-record competition! */

const TRACK: [number, number][] = [
  [180, 105], [400, 78], [635, 108], [700, 215],
  [640, 345], [470, 382], [350, 305], [225, 378],
  [105, 320], [100, 185]
];
const ROAD_HALF = 44;

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const vx = bx - ax, vy = by - ay;
  const wx = px - ax, wy = py - ay;
  const len2 = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / len2));
  const cx = ax + t * vx, cy = ay + t * vy;
  return { d: Math.hypot(px - cx, py - cy), cx, cy };
}

const engine: EngineModule = {
  start(canvas, hooks): EngineHandle {
    const ctx = setupCanvas(canvas);
    const P = new Particles();

    let x = TRACK[0][0], y = TRACK[0][1];
    let vx = 120, vy = 0;
    let heading = 0;
    let score = 0;
    let driftBank = 0;
    let driftMult = 1;
    let nitro = 100;
    let wp = 1;
    let lap = 1;
    const totalLaps = 3;
    let timer = 65;
    let best = bestScore.get('tokyo-drift');
    let paused = false;
    let ended = false;
    let skids: { x1: number; y1: number; x2: number; y2: number; life: number; col: string }[] = [];
    let keys = { left: false, right: false, up: false, down: false, boost: false };
    let pointerSteer: number | null = null;

    const reset = () => {
      x = TRACK[0][0]; y = TRACK[0][1];
      heading = Math.atan2(TRACK[1][1] - TRACK[0][1], TRACK[1][0] - TRACK[0][0]);
      vx = Math.cos(heading) * 90; vy = Math.sin(heading) * 90;
      score = 0; driftBank = 0; driftMult = 1; nitro = 100;
      wp = 1; lap = 1; timer = 65;
      paused = false; ended = false; skids = [];
      hooks.onScore(0);
    };

    const bankPoints = () => {
      if (driftBank >= 15) {
        const add = Math.round(driftBank * driftMult);
        score += add;
        if (score > best) { best = score; bestScore.submit('tokyo-drift', score); }
        hooks.onScore(score);
        audio.beep(520 + Math.min(350, driftMult * 60), 0.08, 'triangle', 0.04, 780);
      }
      driftBank = 0;
      driftMult = 1;
    };

    const onKey = (e: KeyboardEvent) => {
      audio.unlock();
      const d = e.type === 'keydown';
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keys.left = d; e.preventDefault(); }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keys.right = d; e.preventDefault(); }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { keys.up = d; e.preventDefault(); }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { keys.down = d; e.preventDefault(); }
      if (e.key === ' ' || e.key === 'Shift') { keys.boost = d; e.preventDefault(); if (d && ended) reset(); }
      if (d && (e.key === 'p' || e.key === 'P')) paused = !paused;
    };

    const onPointerDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      const r = canvas.getBoundingClientRect();
      const px = ((e.clientX - r.left) * W) / (r.width || W);
      const py = ((e.clientY - r.top) * H) / (r.height || H);
      pointerSteer = Math.atan2(py - y, px - x);
      keys.up = true;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (pointerSteer === null) return;
      const r = canvas.getBoundingClientRect();
      const px = ((e.clientX - r.left) * W) / (r.width || W);
      const py = ((e.clientY - r.top) * H) / (r.height || H);
      pointerSteer = Math.atan2(py - y, px - x);
    };
    const onPointerUp = () => { pointerSteer = null; keys.up = false; };

    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);

    reset();

    const loop = rafLoop((dt) => {
      if (!paused && !ended) {
        timer -= dt;
        if (timer <= 0) {
          timer = 0;
          bankPoints();
          ended = true;
          audio.chord([240, 190, 140], 0.25, 'sawtooth', 0.045);
          hooks.onEnd(score);
        }

        const prevX = x, prevY = y;

        // Steering
        let steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        if (pointerSteer !== null) {
          let diff = pointerSteer - heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          steer = Math.max(-1, Math.min(1, diff * 2.2));
        }
        const spd = Math.hypot(vx, vy);
        heading += steer * (2.65 + Math.min(1.1, spd / 260)) * dt;

        // Forward thrust + slip-angle lateral grip (genuine arcade drift physics!)
        const fx = Math.cos(heading), fy = Math.sin(heading);
        const rx = -fy, ry = fx;
        const throttle = keys.up || pointerSteer !== null ? 1 : keys.down ? -0.45 : 0.35; // gentle auto-cruise so players focus on drifting
        const boosting = keys.boost && nitro > 2;
        if (boosting) {
          nitro = Math.max(0, nitro - 38 * dt);
          P.burst(x - fx * 14, y - fy * 14, 2, ['#38bdf8', '#a855f7', '#fde047'], 95, 0, 3);
        } else {
          nitro = Math.min(100, nitro + 11 * dt);
        }

        const accel = (boosting ? 470 : 305) * throttle;
        vx += fx * accel * dt;
        vy += fy * accel * dt;

        // Decompose velocity into forward & lateral components
        const vFwd = vx * fx + vy * fy;
        const vLat = vx * rx + vy * ry;
        const grip = Math.abs(steer) > 0.2 ? 2.6 : 5.4; // looser rear grip while carving turns!
        const nextLat = vLat * Math.max(0, 1 - grip * dt);
        const nextFwd = vFwd * (1 - 0.85 * dt);
        vx = fx * nextFwd + rx * nextLat;
        vy = fy * nextFwd + ry * nextLat;

        x += vx * dt;
        y += vy * dt;

        // Check road distance
        let minRoad = Infinity;
        let nearX = x, nearY = y;
        for (let i = 0; i < TRACK.length; i++) {
          const [ax, ay] = TRACK[i];
          const [bx, by] = TRACK[(i + 1) % TRACK.length];
          const seg = distToSegment(x, y, ax, ay, bx, by);
          if (seg.d < minRoad) { minRoad = seg.d; nearX = seg.cx; nearY = seg.cy; }
        }

        // Slip angle detection -> DRIFT SCORING!
        const slip = Math.abs(vLat);
        if (slip > 48 && spd > 95 && minRoad <= ROAD_HALF + 6) {
          driftBank += slip * 0.42 * dt;
          driftMult = Math.min(5, 1 + Math.floor(driftBank / 90));
          skids.push({ x1: prevX - fx * 8, y1: prevY - fy * 8, x2: x - fx * 8, y2: y - fy * 8, life: 2.2, col: driftMult >= 3 ? '#f43f5e' : '#38bdf8' });
          if (skids.length > 260) skids.shift();
          if (Math.random() < 0.55) P.burst(x - fx * 12, y - fy * 12, 1, ['#cbd5e1', '#38bdf8'], 35, -20, 3.5);
        } else if (slip < 26 && driftBank > 0) {
          bankPoints();
        }

        // Barrier collision if far off-track
        if (minRoad > ROAD_HALF + 8) {
          vx *= 0.65; vy *= 0.65;
          x += (nearX - x) * 0.28;
          y += (nearY - y) * 0.28;
          driftBank = 0; driftMult = 1;
          audio.beep(120, 0.06, 'sawtooth', 0.03);
        }

        // Waypoint / Lap progression
        const [wx, wy] = TRACK[wp];
        if (Math.hypot(wx - x, wy - y) < ROAD_HALF + 18) {
          score += 120;
          hooks.onScore(score);
          audio.beep(660, 0.07, 'triangle', 0.04, 880);
          wp = (wp + 1) % TRACK.length;
          if (wp === 1) {
            bankPoints();
            if (lap >= totalLaps) {
              const timeBonus = Math.round(timer * 35);
              score += 600 + timeBonus;
              if (score > best) { best = score; bestScore.submit('tokyo-drift', score); }
              hooks.onScore(score);
              ended = true;
              audio.chord([523, 659, 784, 1046], 0.28, 'triangle', 0.05);
              hooks.onEnd(score);
            } else {
              lap++;
              timer = Math.min(75, timer + 16);
              score += 350;
              hooks.onScore(score);
              audio.chord([523, 659, 784], 0.16, 'triangle', 0.045);
            }
          }
        }

        for (const s of skids) s.life -= dt;
        skids = skids.filter((s) => s.life > 0);
        P.update(dt);
      }

      // Render midnight cyber city background
      ctx.fillStyle = '#060816';
      ctx.fillRect(0, 0, W, H);

      // Subtle cyber grid
      ctx.strokeStyle = 'rgba(56,189,248,0.06)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < W; gx += 40) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
      for (let gy = 0; gy < H; gy += 40) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }

      // Neon Track Outer Glow + Asphalt + Centerline
      const traceLoop = () => {
        ctx.beginPath();
        ctx.moveTo(TRACK[0][0], TRACK[0][1]);
        for (let i = 1; i < TRACK.length; i++) ctx.lineTo(TRACK[i][0], TRACK[i][1]);
        ctx.closePath();
      };

      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      traceLoop();
      ctx.strokeStyle = 'rgba(236, 72, 153, 0.45)';
      ctx.lineWidth = ROAD_HALF * 2 + 12;
      ctx.stroke();

      traceLoop();
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = ROAD_HALF * 2;
      ctx.stroke();

      ctx.setLineDash([12, 14]);
      traceLoop();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Glowing checkpoint gate
      const [wx, wy] = TRACK[wp];
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#fde047';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(wx, wy, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Skid marks
      for (const s of skids) {
        ctx.globalAlpha = Math.min(0.65, s.life * 0.3);
        ctx.strokeStyle = s.col;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
      }
      ctx.globalAlpha = 1;

      P.draw(ctx);

      // Drift Car
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(heading);
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#0ea5e9';
      rr(ctx, -15, -9, 30, 18, 5);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      rr(ctx, -4, -7, 12, 14, 3);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(12, -7, 3, 4);
      ctx.fillRect(12, 3, 3, 4);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(-15, -7, 3, 4);
      ctx.fillRect(-15, 3, 3, 4);
      ctx.restore();

      // HUD Bar
      overlayPanel(ctx, 14, 10, W - 28, 38);
      plainText(ctx, `LAP ${lap}/${totalLaps}`, 32, 29, 14, '#38bdf8', 'left', 800);
      plainText(ctx, `TIME ${timer.toFixed(1)}s`, 148, 29, 14, timer < 10 ? '#f43f5e' : '#f8fafc', 'left', 800);
      plainText(ctx, `SCORE ${score}`, 310, 29, 15, '#fde047', 'left', 800);
      if (driftBank >= 10) {
        glowText(ctx, `DRIFT +${Math.round(driftBank)} x${driftMult}`, 520, 29, 15, '#ec4899', 10);
      } else {
        plainText(ctx, `BEST ${best}`, 520, 29, 13, '#94a3b8', 'center', 700);
      }

      // Nitro bar
      plainText(ctx, 'NOS', 658, 29, 11, '#38bdf8', 'right', 800);
      ctx.fillStyle = 'rgba(30,41,59,0.9)';
      rr(ctx, 666, 22, 104, 14, 7); ctx.fill();
      ctx.fillStyle = '#a855f7';
      rr(ctx, 668, 24, Math.max(4, nitro), 10, 5); ctx.fill();

      plainText(ctx, CREDIT, W - 14, H - 10, 10, 'rgba(148,163,184,0.55)', 'right', 500);

      if (paused || ended) {
        overlayPanel(ctx, W / 2 - 195, H / 2 - 76, 390, 152);
        glowText(ctx, ended ? (lap >= totalLaps && timer > 0 ? 'CIRCUIT CHAMPION!' : 'TIME UP!') : 'PAUSED', W / 2, H / 2 - 22, 26, ended ? '#fde047' : '#38bdf8');
        plainText(ctx, ended ? `Final Drift Score: ${score} · Best: ${best}` : 'Press P or Pause to resume', W / 2, H / 2 + 12, 15, '#f8fafc');
        if (ended) plainText(ctx, 'Tap / Space / Restart to race again', W / 2, H / 2 + 42, 13, '#94a3b8');
      }
    });

    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('keyup', onKey);
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (action === 'left') keys.left = down;
        if (action === 'right') keys.right = down;
        if (action === 'jump') { keys.up = down; keys.boost = down; }
      }
    };
  }
};

export default engine;
