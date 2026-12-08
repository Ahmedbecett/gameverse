import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Turbo Rally — original GameVerse Studio top-down rally racer.
   Procedural track, grip/drift physics, lap timing, rival ghost car, boost pads.
   Defensive canvas/fx checks for headless tests. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Pt = { x: number; y: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    // oval-ish procedural track points
    const track: Pt[] = [];
    const CX = W / 2, CY = H / 2 + 10;
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const rx = 280 + Math.sin(a * 3) * 40 + Math.cos(a * 2) * 25;
      const ry = 140 + Math.cos(a * 3) * 28;
      track.push({ x: CX + Math.cos(a) * rx, y: CY + Math.sin(a) * ry });
    }
    const TRACK_W = 64;

    let carA = 0; // progress index float along track
    let carX = track[0].x, carY = track[0].y, heading = 0;
    let vel = 0, drift = 0;
    let rivalA = 0.5, rivalSpeed = 0;
    let lap = 0, lapTime = 0, bestLap = Infinity, totalTime = 0;
    let score = 0, best = bestScore.get('turbo-rally');
    let boost = 0, boosting = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0;
    let sparks: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    const keys = new Set<string>();
    let pointerX: number | null = null;
    let pointerDown = false;

    const TOTAL_LAPS = 3;
    const accel = 340, maxSpd = 360, brake = 420;

    const trackAt = (a: number): { x: number; y: number; h: number } => {
      const n = track.length;
      const i = ((a % n) + n) % n;
      const i0 = Math.floor(i);
      const t = i - i0;
      const p0 = track[i0 % n];
      const p1 = track[(i0 + 1) % n];
      const x = p0.x + (p1.x - p0.x) * t;
      const y = p0.y + (p1.y - p0.y) * t;
      const h = Math.atan2(p1.y - p0.y, p1.x - p0.x);
      return { x, y, h };
    };

    const offTrack = (x: number, y: number) => {
      // distance to nearest track point
      let min = 999;
      for (const p of track) {
        const d = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (d < min) min = d;
      }
      return Math.sqrt(min) > TRACK_W;
    };

    const reset = () => {
      const s = trackAt(0);
      carA = 0; carX = s.x; carY = s.y; heading = s.h;
      vel = 0; drift = 0;
      rivalA = 3; rivalSpeed = 200;
      lap = 0; lapTime = 0; bestLap = Infinity; totalTime = 0;
      score = 0; boost = 0; boosting = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0;
      sparks = []; keys.clear();
      pointerX = null; pointerDown = false;
      hooks.onScore(0);
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 40 + (i % 4) * 25;
        sparks.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35, col });
      }
      if (sparks.length > 120) sparks.splice(0, sparks.length - 120);
    };

    const finish = () => {
      ended = true;
      const bonus = Math.max(0, 2000 - Math.floor(totalTime * 20));
      score += bonus;
      if (score > best) { best = score; bestScore.submit('turbo-rally', score); }
      audio.chord([523, 659, 784, 1047], 0.18, 'triangle', 0.05);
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
        if (!started && (k === ' ' || k === 'Enter')) { started = true; return; }
        keys.add(k);
      } else keys.delete(k);
    };
    const onPointer = (e: PointerEvent) => {
      audio.unlock();
      if (e.type === 'pointerdown') {
        if (ended) { reset(); return; }
        if (!started) { started = true; return; }
        pointerDown = true;
      }
      if (e.type === 'pointerup') pointerDown = false;
      if (e.type === 'pointermove' || e.type === 'pointerdown') {
        const rect = canvas.getBoundingClientRect();
        pointerX = ((e.clientX - rect.left) * W) / (rect.width || W);
      }
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', onPointer);
    canvas.addEventListener('pointerup', onPointer);
    canvas.addEventListener('pointermove', onPointer);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        totalTime += dt;
        lapTime += dt;
        shake = Math.max(0, shake - dt * 16);
        if (boosting > 0) boosting -= dt;

        // controls
        let steer = 0;
        let thr = 0;
        if (keys.has('ArrowLeft') || keys.has('a')) steer -= 1;
        if (keys.has('ArrowRight') || keys.has('d')) steer += 1;
        if (keys.has('ArrowUp') || keys.has('w')) thr += 1;
        if (keys.has('ArrowDown') || keys.has('s')) thr -= 1;
        if (pointerX !== null && pointerDown) {
          const s = trackAt(carA);
          const rel = pointerX - s.x;
          steer = Math.max(-1, Math.min(1, rel / 80));
          thr = 1;
        }
        if (keys.has(' ')) { thr = 1; boost = Math.max(0, boost); }

        const grip = offTrack(carX, carY) ? 0.55 : 1;
        const boostMul = boosting > 0 ? 1.45 : 1;

        if (thr > 0) vel += accel * grip * boostMul * dt;
        else if (thr < 0) vel -= brake * dt;
        else vel -= 180 * grip * dt;
        vel = Math.max(-80, Math.min(maxSpd * boostMul, vel));

        // steering scales with speed
        const speedFactor = Math.min(1, Math.abs(vel) / 140);
        heading += steer * 2.4 * speedFactor * (vel >= 0 ? 1 : -1) * dt;
        drift += (steer * speedFactor * Math.sign(vel) - drift) * Math.min(1, dt * 6);

        carX += Math.cos(heading) * vel * dt;
        carY += Math.sin(heading) * vel * dt;

        // progress along track (nearest point)
        let bestI = 0, bestD = 999;
        for (let i = 0; i < track.length; i++) {
          const d = (track[i].x - carX) ** 2 + (track[i].y - carY) ** 2;
          if (d < bestD) { bestD = d; bestI = i; }
        }
        const prev = carA;
        // unwrap
        let diff = bestI - ((prev % track.length) + track.length) % track.length;
        if (diff > track.length / 2) diff -= track.length;
        if (diff < -track.length / 2) diff += track.length;
        carA = prev + diff;

        // lap detection: crossed start going forward
        const lapsDone = Math.floor(carA / track.length);
        if (lapsDone > lap) {
          lap = lapsDone;
          score += 500 + Math.max(0, 200 - Math.floor(lapTime * 10));
          if (lapTime < bestLap) {
            bestLap = lapTime;
            score += 150;
            audio.chord([660, 880], 0.1, 'triangle', 0.05);
          } else {
            audio.beep(560, 0.1, 'triangle', 0.05, 760);
          }
          lapTime = 0;
          hooks.onScore(score);
          burst(carX, carY, '#22d3ee', 16);
          if (lap >= TOTAL_LAPS) finish();
        }

        // rival
        rivalSpeed = 190 + Math.min(80, elapsed * 2) + (offTrack(trackAt(rivalA).x, trackAt(rivalA).y) ? -40 : 0);
        rivalA += (rivalSpeed / 40) * dt;
        // boost pads every 16 points
        if (bestI % 16 < 2 && boosting <= 0 && Math.abs(vel) > 50) {
          boosting = 0.8;
          audio.beep(700, 0.12, 'sine', 0.04, 1100);
          burst(carX, carY, '#fde047', 10);
        }

        score += Math.max(0, Math.floor(vel * dt * 0.1));
        hooks.onScore(score);

        for (const sp of sparks) { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.life -= dt; }
        sparks = sparks.filter((sp) => sp.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 58) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#050816');
        bg.addColorStop(1, '#0c1a33');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // grass infield/outfield texture
        ctx.fillStyle = 'rgba(16,185,129,.06)';
        ctx.fillRect(0, 0, W, H);

        // track path
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = TRACK_W * 2;
        ctx.beginPath();
        track.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.closePath();
        ctx.stroke();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = TRACK_W * 2 - 8;
        ctx.stroke();
        // center dashes
        ctx.strokeStyle = 'rgba(226,232,240,.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 16]);
        ctx.beginPath();
        track.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);
        // outer kerbs
        ctx.strokeStyle = 'rgba(244,63,94,.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        track.forEach((p, i) => {
          const n = track[(i + 1) % track.length];
          const h = Math.atan2(n.y - p.y, n.x - p.x) + Math.PI / 2;
          const ox = Math.cos(h) * TRACK_W, oy = Math.sin(h) * TRACK_W;
          if (i) ctx.lineTo(p.x + ox, p.y + oy);
          else ctx.moveTo(p.x + ox, p.y + oy);
        });
        ctx.closePath();
        ctx.stroke();

        // start/finish
        const s0 = trackAt(0);
        ctx.save();
        ctx.translate(s0.x, s0.y);
        ctx.rotate(s0.h);
        ctx.fillStyle = '#e2e8f0';
        for (let r = -3; r < 3; r++)
          for (let c = -1; c < 1; c++)
            if ((r + c) % 2 === 0) ctx.fillRect(r * 8, c * 14, 8, 14);
        ctx.restore();

        // boost pads
        for (let i = 0; i < track.length; i += 16) {
          const p = track[i];
          ctx.fillStyle = 'rgba(253,224,71,.5)';
          ctx.shadowColor = '#fde047';
          ctx.shadowBlur = 10;
          ctx.fillRect(p.x - 10, p.y - 6, 20, 12);
          ctx.shadowBlur = 0;
        }

        // rival
        const rs = trackAt(rivalA);
        ctx.save();
        ctx.translate(rs.x, rs.y);
        ctx.rotate(rs.h);
        ctx.fillStyle = '#f43f5e';
        ctx.shadowColor = '#f43f5e';
        ctx.shadowBlur = 12;
        ctx.fillRect(-14, -8, 28, 16);
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff';
        ctx.fillRect(-4, -5, 10, 10);
        ctx.restore();

        // player car
        ctx.save();
        ctx.translate(carX, carY);
        ctx.rotate(heading);
        if (boosting > 0) {
          ctx.fillStyle = 'rgba(34,211,238,.5)';
          ctx.beginPath();
          ctx.moveTo(-14, -5);
          ctx.lineTo(-30 - Math.random() * 10, 0);
          ctx.lineTo(-14, 5);
          ctx.closePath();
          ctx.fill();
        }
        const body = offTrack(carX, carY) ? '#94a3b8' : '#22d3ee';
        ctx.fillStyle = body;
        ctx.shadowColor = body;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(-16, -9, 32, 18, 4) : ctx.fillRect(-16, -9, 32, 18);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fde047';
        ctx.fillRect(2, -6, 10, 12);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-14, -11, 8, 4);
        ctx.fillRect(-14, 7, 8, 4);
        ctx.fillRect(6, -11, 8, 4);
        ctx.fillRect(6, 7, 8, 4);
        // drift sparks
        if (Math.abs(drift) > 0.4 && Math.abs(vel) > 100 && rich) {
          burst(carX - Math.cos(heading) * 16, carY - Math.sin(heading) * 16, '#fde047', 1);
        }
        ctx.restore();

        for (const sp of sparks) {
          ctx.globalAlpha = Math.max(0, sp.life / 0.35);
          ctx.fillStyle = sp.col;
          ctx.beginPath(); ctx.arc(sp.x, sp.y, 2.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 30);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText(`LAP ${Math.min(lap + 1, TOTAL_LAPS)}/${TOTAL_LAPS} · ${lapTime.toFixed(1)}s`, W / 2, 30);
        ctx.textAlign = 'right';
        ctx.fillStyle = bestLap < Infinity ? '#fde047' : '#94a3b8';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText(bestLap < Infinity ? `BEST LAP ${bestLap.toFixed(1)}s` : `SPEED ${Math.abs(Math.round(vel))}`, W - 18, 30);
        if (boosting > 0) {
          ctx.textAlign = 'center';
          ctx.fillStyle = '#22d3ee';
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.fillText('BOOST!', W / 2, 52);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#0c1a33';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = TRACK_W * 2;
        ctx.beginPath();
        track.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(carX - 12, carY - 7, 24, 14);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Lap: ${lap + 1}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('TURBO RALLY', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('WASD / Arrows · hold pointer to drive · 3 laps · hit yellow pads', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Race Complete — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `Best lap ${bestLap === Infinity ? '—' : bestLap.toFixed(1) + 's'} · Space / Restart` : 'Press P or Pause to resume', W / 2, H / 2 + 26);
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
        if (action === 'jump') { if (!started) started = true; }
        if (action === 'left') keys.add('ArrowLeft');
        if (action === 'right') keys.add('ArrowRight');
      }
    };
  }
};
export default engine;
