import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Kart Rush — original GameVerse Studio kart racer.
   Top-down sprint, drift-boost on curves, coin pickups, 3-lap time trial.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Pt = { x: number; y: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    // rounded rectangle-ish track
    const track: Pt[] = [];
    const CX = W / 2, CY = H / 2 + 20;
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      // superellipse-ish
      const rx = 300 + Math.cos(a * 4) * 20;
      const ry = 150 + Math.sin(a * 4) * 16;
      track.push({ x: CX + Math.cos(a) * rx, y: CY + Math.sin(a) * ry });
    }
    const TRACK_W = 58;

    let carA = 0, carX = 0, carY = 0, heading = 0, vel = 0;
    let lap = 0, lapT = 0, bestLap = Infinity, totalT = 0;
    let score = 0, best = bestScore.get('kart-rush');
    let boost = 0, coins = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0;
    let sparks: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let coinList: { a: number; got: boolean }[] = [];
    const keys = new Set<string>();
    let pointerDrive = false, pointerX = 0;

    const TOTAL_LAPS = 3;

    const trackAt = (a: number) => {
      const n = track.length;
      const i = ((a % n) + n) % n;
      const i0 = Math.floor(i);
      const t = i - i0;
      const p0 = track[i0 % n];
      const p1 = track[(i0 + 1) % n];
      return {
        x: p0.x + (p1.x - p0.x) * t,
        y: p0.y + (p1.y - p0.y) * t,
        h: Math.atan2(p1.y - p0.y, p1.x - p0.x)
      };
    };

    const distToTrack = (x: number, y: number) => {
      let min = 1e9;
      for (const p of track) {
        const d = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (d < min) min = d;
      }
      return Math.sqrt(min);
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

    const reset = () => {
      const s = trackAt(0);
      carA = 0; carX = s.x; carY = s.y; heading = s.h; vel = 0;
      lap = 0; lapT = 0; bestLap = Infinity; totalT = 0;
      score = 0; boost = 0; coins = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0;
      sparks = []; keys.clear();
      pointerDrive = false;
      coinList = Array.from({ length: 12 }, (_, i) => ({ a: i * 6 + 2, got: false }));
      hooks.onScore(0);
    };

    const finish = () => {
      ended = true;
      score += coins * 25;
      const bonus = Math.max(0, 1500 - Math.floor(totalT * 15));
      score += bonus;
      if (score > best) { best = score; bestScore.submit('kart-rush', score); }
      audio.chord([523, 659, 784, 1047], 0.16, 'triangle', 0.05);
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
      if (e.type === 'pointerup') { pointerDrive = false; return; }
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      pointerDrive = true;
      const rect = canvas.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) * W) / (rect.width || W);
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', onPointer);
    canvas.addEventListener('pointerup', onPointer);
    canvas.addEventListener('pointermove', onPointer);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        totalT += dt;
        lapT += dt;
        shake = Math.max(0, shake - dt * 16);
        if (boost > 0) boost -= dt;

        let steer = 0, thr = 0;
        if (keys.has('ArrowLeft') || keys.has('a')) steer -= 1;
        if (keys.has('ArrowRight') || keys.has('d')) steer += 1;
        if (keys.has('ArrowUp') || keys.has('w')) thr += 1;
        if (keys.has('ArrowDown') || keys.has('s')) thr -= 1;
        if (pointerDrive) {
          const s = trackAt(carA);
          const rel = pointerX - s.x;
          steer = Math.max(-1, Math.min(1, rel / 90));
          thr = 1;
        }

        const off = distToTrack(carX, carY) > TRACK_W;
        const grip = off ? 0.5 : 1;
        const mul = boost > 0 ? 1.5 : 1;

        if (thr > 0) vel += 360 * grip * mul * dt;
        else if (thr < 0) vel -= 400 * dt;
        else vel -= 160 * grip * dt;
        vel = Math.max(-60, Math.min(380 * mul, vel));

        // drift detection
        const drifting = Math.abs(steer) > 0.6 && Math.abs(vel) > 200;
        if (drifting && thr > 0) {
          boost = Math.min(1.2, boost + dt * 0.5);
          if (Math.random() < 0.3) burst(carX, carY, '#fde047', 1);
        }

        const sf = Math.min(1, Math.abs(vel) / 120);
        heading += steer * 2.5 * sf * (vel >= 0 ? 1 : -1) * dt;
        carX += Math.cos(heading) * vel * dt;
        carY += Math.sin(heading) * vel * dt;

        // progress
        let bestI = 0, bestD = 1e9;
        for (let i = 0; i < track.length; i++) {
          const d = (track[i].x - carX) ** 2 + (track[i].y - carY) ** 2;
          if (d < bestD) { bestD = d; bestI = i; }
        }
        let diff = bestI - ((carA % track.length) + track.length) % track.length;
        if (diff > track.length / 2) diff -= track.length;
        if (diff < -track.length / 2) diff += track.length;
        carA += diff;

        const lapsDone = Math.floor(carA / track.length);
        if (lapsDone > lap) {
          lap = lapsDone;
          score += 400 + Math.max(0, 150 - Math.floor(lapT * 8));
          if (lapT < bestLap) {
            bestLap = lapT;
            score += 120;
            audio.chord([660, 880], 0.08, 'triangle', 0.05);
          } else audio.beep(560, 0.08, 'triangle', 0.04, 760);
          lapT = 0;
          hooks.onScore(score);
          if (lap >= TOTAL_LAPS) finish();
        }

        // coins
        for (const c of coinList) {
          if (c.got) continue;
          const p = trackAt(c.a);
          if (Math.hypot(p.x - carX, p.y - carY) < 28) {
            c.got = true;
            coins++;
            score += 20;
            audio.beep(780 + coins * 20, 0.05, 'sine', 0.04);
            burst(p.x, p.y, '#fde047', 8);
            hooks.onScore(score);
          }
        }

        // boost pads every 12 points
        if (bestI % 12 < 2 && boost <= 0 && Math.abs(vel) > 80) {
          boost = 0.7;
          audio.beep(700, 0.1, 'sine', 0.04, 1100);
        }

        for (const sp of sparks) { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.life -= dt; }
        sparks = sparks.filter((sp) => sp.life > 0);
        score += Math.max(0, Math.floor(vel * dt * 0.06));
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 58) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#06140a');
        bg.addColorStop(1, '#0a1a2e');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // infield grass
        ctx.fillStyle = 'rgba(34,197,94,.08)';
        ctx.fillRect(0, 0, W, H);

        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = TRACK_W * 2;
        ctx.beginPath();
        track.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.closePath();
        ctx.stroke();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = TRACK_W * 2 - 6;
        ctx.stroke();
        // dashes
        ctx.strokeStyle = 'rgba(226,232,240,.3)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 14]);
        ctx.beginPath();
        track.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);
        // kerbs
        ctx.strokeStyle = 'rgba(56,189,248,.5)';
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

        // start line
        const s0 = trackAt(0);
        ctx.save();
        ctx.translate(s0.x, s0.y);
        ctx.rotate(s0.h);
        for (let r = -2; r < 2; r++)
          for (let c = -1; c < 1; c++)
            if ((r + c) % 2 === 0) {
              ctx.fillStyle = '#e2e8f0';
              ctx.fillRect(r * 10, c * 14, 10, 14);
            }
        ctx.restore();

        // coins
        for (const c of coinList) {
          if (c.got) continue;
          const p = trackAt(c.a);
          ctx.fillStyle = '#fde047';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 12;
          ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#b45309';
          ctx.font = 'bold 10px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('¢', p.x, p.y + 0.5);
        }

        // car
        ctx.save();
        ctx.translate(carX, carY);
        ctx.rotate(heading);
        if (boost > 0) {
          ctx.fillStyle = 'rgba(34,211,238,.55)';
          ctx.beginPath();
          ctx.moveTo(-14, -5);
          ctx.lineTo(-32 - Math.random() * 8, 0);
          ctx.lineTo(-14, 5);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = '#f43f5e';
        ctx.shadowColor = '#f43f5e';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(-16, -9, 32, 18, 5) : ctx.fillRect(-16, -9, 32, 18);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fde047';
        ctx.fillRect(4, -6, 8, 12);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-12, -12, 8, 4);
        ctx.fillRect(-12, 8, 8, 4);
        ctx.fillRect(6, -12, 8, 4);
        ctx.fillRect(6, 8, 8, 4);
        ctx.restore();

        for (const sp of sparks) {
          ctx.globalAlpha = Math.max(0, sp.life / 0.35);
          ctx.fillStyle = sp.col;
          ctx.beginPath(); ctx.arc(sp.x, sp.y, 2.5, 0, Math.PI * 2); ctx.fill();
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
        ctx.fillText(`LAP ${Math.min(lap + 1, TOTAL_LAPS)}/${TOTAL_LAPS} · ${lapT.toFixed(1)}s`, W / 2, 30);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#fde047';
        ctx.fillText(`¢ ${coins} · ${bestLap < Infinity ? bestLap.toFixed(1) + 's best' : Math.abs(Math.round(vel)) + ' spd'}`, W - 16, 30);
        if (driftShow()) {
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fde047';
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.fillText('DRIFT BOOST!', W / 2, 52);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#0a1a2e';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = TRACK_W * 2;
        ctx.beginPath();
        track.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(carX - 12, carY - 7, 24, 14);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Lap: ${lap + 1}`, 20, 30);
      }

      function driftShow() { return boost > 0; }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('KART RUSH', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('WASD / arrows · hold pointer to drive · drift for boost · 3 laps', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Race Complete — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `¢ ${coins} collected · Space / Restart` : 'Press P or Pause to resume', W / 2, H / 2 + 26);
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
