import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Beat Drop — original GameVerse Studio rhythm game.
   Four lanes, procedural beat patterns, perfect/good timing windows, streak meter.
   Defensive canvas/fx checks preserve headless unit-test compatibility. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Note = { lane: number; t: number; hit: boolean; missed: boolean };
type Judge = 'perfect' | 'good' | 'miss';

const LANES = 4;
const LANE_W = 78;
const OX = (W - LANES * LANE_W) / 2;
const HIT_Y = H - 90;
const APPROACH = 1.8; // seconds for a note to travel

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let notes: Note[] = [];
    let score = 0, best = bestScore.get('beat-drop');
    let streak = 0, maxStreak = 0, perfects = 0, goods = 0, misses = 0;
    let songTime = 0, nextSpawn = 0.8, bpm = 120, beat = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, flash = 0, lastJudge: Judge | null = null, judgeT = 0;
    let sparks: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    const keys = new Set<string>();
    const held = [false, false, false, false];

    const SONG_LEN = 60; // seconds
    const KEY_MAP: Record<string, number> = { d: 0, f: 1, j: 2, k: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };

    const laneX = (i: number) => OX + i * LANE_W + LANE_W / 2;

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 60 + (i % 3) * 40;
        sparks.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35, col });
      }
      if (sparks.length > 140) sparks.splice(0, sparks.length - 140);
    };

    const reset = () => {
      notes = [];
      score = 0; streak = 0; maxStreak = 0; perfects = 0; goods = 0; misses = 0;
      songTime = 0; nextSpawn = 0.7; bpm = 118; beat = 0;
      paused = false; ended = false; started = false;
      shake = 0; flash = 0; lastJudge = null; judgeT = 0;
      sparks = [];
      keys.clear();
      held.fill(false);
      hooks.onScore(0);
    };

    const finish = (cleared: boolean) => {
      ended = true;
      if (cleared) {
        const bonus = Math.max(0, 800 - misses * 40) + maxStreak * 10;
        score += bonus;
        audio.chord([523, 659, 784, 1047], 0.18, 'triangle', 0.05);
      } else {
        audio.chord([330, 262, 196], 0.2, 'sawtooth', 0.05);
      }
      if (score > best) { best = score; bestScore.submit('beat-drop', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const judge = (lane: number) => {
      if (!started || paused || ended) return;
      audio.unlock();
      held[lane] = true;
      // find nearest unhit note in lane within window
      let target: Note | null = null;
      let bestDt = 999;
      for (const n of notes) {
        if (n.lane !== lane || n.hit || n.missed) continue;
        const dt = Math.abs(n.t - songTime);
        if (dt < bestDt) { bestDt = dt; target = n; }
      }
      if (!target || bestDt > 0.18) {
        // empty hit — soft penalty
        streak = 0;
        audio.beep(180, 0.05, 'square', 0.025);
        return;
      }
      target.hit = true;
      const x = laneX(lane);
      if (bestDt <= 0.06) {
        perfects++;
        streak++;
        score += 100 + Math.min(150, streak * 5);
        lastJudge = 'perfect';
        audio.beep(880 + lane * 60, 0.07, 'sine', 0.05, 1200);
        burst(x, HIT_Y, '#fde047', 14);
      } else {
        goods++;
        streak++;
        score += 60 + Math.min(80, streak * 3);
        lastJudge = 'good';
        audio.beep(660 + lane * 40, 0.06, 'triangle', 0.04, 880);
        burst(x, HIT_Y, '#22d3ee', 8);
      }
      maxStreak = Math.max(maxStreak, streak);
      judgeT = 0.45;
      flash = 0.15;
      hooks.onScore(score);
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      const k = e.key;
      if (down) {
        if (ended && (k === ' ' || k === 'Enter')) { reset(); return; }
        if (k === 'p' || k === 'P') { paused = !paused; return; }
        if (!started && (k === ' ' || k === 'Enter')) { started = true; return; }
        const lane = KEY_MAP[k];
        if (lane !== undefined && !keys.has(k)) {
          keys.add(k);
          judge(lane);
        }
      } else {
        keys.delete(k);
        const lane = KEY_MAP[k];
        if (lane !== undefined) held[lane] = false;
      }
    };
    const pointer = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || W);
      const lane = Math.floor((px - OX) / LANE_W);
      if (lane >= 0 && lane < LANES) judge(lane);
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', pointer);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        songTime += dt;
        beat += dt * (bpm / 60);
        if (flash > 0) flash -= dt;
        if (judgeT > 0) judgeT -= dt;
        shake = Math.max(0, shake - dt * 16);

        // procedural pattern: every beat, sometimes off-beat 8ths
        if (songTime >= nextSpawn) {
          const b = Math.floor(beat);
          const pattern = b % 8;
          let lane = -1;
          if (pattern === 0 || pattern === 3 || pattern === 6) lane = (b * 3) % LANES;
          else if (pattern === 2 || pattern === 5) lane = (b * 5 + 1) % LANES;
          else if (Math.random() < 0.35) lane = (Math.random() * LANES) | 0;
          if (lane >= 0) notes.push({ lane, t: songTime + APPROACH * 0.15, hit: false, missed: false });
          // denser later
          if (songTime > 20 && Math.random() < 0.4) {
            notes.push({ lane: (lane + 2) % LANES, t: songTime + 60 / bpm * 0.5, hit: false, missed: false });
          }
          nextSpawn = songTime + (60 / bpm) * 0.5;
          bpm = 118 + Math.min(30, songTime * 0.4);
        }

        for (const n of notes) {
          if (n.hit || n.missed) continue;
          if (songTime > n.t + 0.18) {
            n.missed = true;
            misses++;
            streak = 0;
            lastJudge = 'miss';
            judgeT = 0.45;
            shake = 6;
            audio.beep(140, 0.1, 'sawtooth', 0.035, 90);
            hooks.onScore(score);
          }
        }
        notes = notes.filter((n) => !n.hit && songTime < n.t + 0.5 || (!n.hit && !n.missed));
        // keep missed briefly for visual, drop old
        notes = notes.filter((n) => songTime < n.t + 0.6);

        for (const sp of sparks) { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 160 * dt; sp.life -= dt; }
        sparks = sparks.filter((sp) => sp.life > 0);

        if (songTime >= SONG_LEN) finish(true);
        // fail condition: too many misses
        if (misses >= 20) finish(false);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsedSafe() * 58) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#050816');
        bg.addColorStop(1, '#141033');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // lanes
        for (let i = 0; i < LANES; i++) {
          const x = OX + i * LANE_W;
          const g = ctx.createLinearGradient(x, 0, x + LANE_W, 0);
          g.addColorStop(0, 'rgba(148,163,184,.06)');
          g.addColorStop(0.5, held[i] && started ? 'rgba(34,211,238,.20)' : 'rgba(148,163,184,.10)');
          g.addColorStop(1, 'rgba(148,163,184,.06)');
          ctx.fillStyle = g;
          ctx.fillRect(x, 48, LANE_W, H - 60);
          ctx.strokeStyle = 'rgba(148,163,184,.25)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x, 48, LANE_W, H - 60);
        }

        // hit bar
        ctx.fillStyle = flash > 0 ? 'rgba(253,224,71,.9)' : 'rgba(34,211,238,.85)';
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 16;
        ctx.fillRect(OX - 6, HIT_Y - 3, LANES * LANE_W + 12, 6);
        ctx.shadowBlur = 0;

        // notes
        for (const n of notes) {
          const x = laneX(n.lane);
          const progress = 1 - (n.t - songTime) / APPROACH;
          const y = 56 + progress * (HIT_Y - 56);
          if (y < 40 || y > H) continue;
          const col = n.missed ? '#64748b' : n.lane === 0 ? '#22d3ee' : n.lane === 1 ? '#a855f7' : n.lane === 2 ? '#fde047' : '#f43f5e';
          ctx.fillStyle = col;
          ctx.shadowColor = col;
          ctx.shadowBlur = n.hit ? 4 : 12;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(x - 28, y - 10, 56, 20, 8) : ctx.fillRect(x - 28, y - 10, 56, 20);
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        for (const sp of sparks) {
          ctx.globalAlpha = Math.max(0, sp.life / 0.35);
          ctx.fillStyle = sp.col;
          ctx.beginPath(); ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        // judge popup
        if (judgeT > 0 && lastJudge) {
          ctx.globalAlpha = Math.min(1, judgeT / 0.2);
          ctx.fillStyle = lastJudge === 'perfect' ? '#fde047' : lastJudge === 'good' ? '#22d3ee' : '#f43f5e';
          ctx.font = 'bold 26px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(lastJudge.toUpperCase(), W / 2, HIT_Y - 50);
          ctx.globalAlpha = 1;
        }

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 14px system-ui, sans-serif';
        ctx.fillText(`${Math.min(SONG_LEN, Math.floor(songTime))}s / ${SONG_LEN}s · ${Math.round(bpm)} BPM`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = streak > 4 ? '#fde047' : '#94a3b8';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText(`STREAK ${streak}`, W - 18, 32);
        // lane hints
        ctx.textAlign = 'center';
        ctx.font = '700 13px system-ui, sans-serif';
        const hints = ['D', 'F', 'J', 'K'];
        for (let i = 0; i < LANES; i++) {
          ctx.fillStyle = held[i] && started ? '#22d3ee' : 'rgba(148,163,184,.7)';
          ctx.fillText(hints[i], laneX(i), H - 28);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 8);
        ctx.restore();
      } else {
        ctx.fillStyle = '#080e24';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Streak: ${streak}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('BEAT DROP', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('D F J K or ← ↓ ↑ → · hit notes on the glowing bar', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        const title = ended
          ? `Track Complete — ${perfects}P ${goods}G ${misses}M · Score ${score}`
          : 'Paused';
        ctx.fillText(title, W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Tap or press Space / Restart for an encore' : 'Press P or Pause to resume', W / 2, H / 2 + 26);
      }
    });

    // stable time source for shake (songTime may be 0 when paused)
    function elapsedSafe() { return songTime; }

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
        const map: Record<string, number> = { left: 0, down: 1, up: 2, right: 3, jump: 2 };
        const lane = map[action];
        if (lane !== undefined) judge(lane);
      }
    };
  }
};
export default engine;
