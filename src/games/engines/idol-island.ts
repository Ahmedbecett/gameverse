import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Idol Island — original GameVerse Studio rhythm-tap board.
   Tap the beat tiles in sequence as the pulse ring closes.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Note = { lane: number; t: number; hit: boolean };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    const LANES = 4;
    const laneX = (ln: number) => 140 + ln * ((W - 280) / (LANES - 1));
    const HIT_Y = H - 110;

    let notes: Note[] = [];
    let score = 0, best = bestScore.get('idol-island');
    let combo = 0, maxCombo = 0, lives = 5;
    let bpm = 100, songT = 0, nextSpawn = 0.5, measure = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0;
    let flash = [0, 0, 0, 0];
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const reset = () => {
      notes = [];
      score = 0; combo = 0; maxCombo = 0; lives = 5;
      bpm = 100; songT = 0; nextSpawn = 0.5; measure = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0;
      flash = [0, 0, 0, 0];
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
      if (particles.length > 150) particles.splice(0, particles.length - 150);
    };

    const hitLane = (ln: number) => {
      if (ended || paused || !started) return;
      flash[ln] = 0.15;
      // find earliest unhit note in lane within window
      let target: Note | null = null;
      let bestD = 0.22;
      for (const n of notes) {
        if (n.hit || n.lane !== ln) continue;
        const d = Math.abs(n.t - songT);
        if (d < bestD) { bestD = d; target = n; }
      }
      if (target) {
        target.hit = true;
        combo++;
        maxCombo = Math.max(maxCombo, combo);
        const quality = bestD < 0.08 ? 100 : bestD < 0.15 ? 70 : 40;
        const pts = quality + Math.min(100, combo * 5);
        score += pts;
        flash[ln] = 0.25;
        burst(laneX(ln), HIT_Y, bestD < 0.08 ? '#fde047' : '#22d3ee', 12);
        audio.beep(520 + ln * 90, 0.07, 'triangle', 0.05);
        floats.push({
          x: laneX(ln), y: HIT_Y - 30,
          text: bestD < 0.08 ? `PERFECT +${pts}` : `GOOD +${pts}`,
          life: 0.6,
          col: bestD < 0.08 ? '#fde047' : '#22d3ee'
        });
        hooks.onScore(score);
      } else {
        // empty tap breaks combo lightly
        if (combo > 8) {
          combo = Math.floor(combo / 2);
          audio.beep(160, 0.06, 'square', 0.03);
          floats.push({ x: laneX(ln), y: HIT_Y - 20, text: 'MISS', life: 0.5, col: '#64748b' });
        }
      }
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      const map: Record<string, number> = {
        d: 0, f: 1, j: 2, k: 3,
        ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3
      };
      if (e.key in map) { hitLane(map[e.key]); e.preventDefault?.(); }
      if (e.key === ' ') e.preventDefault?.();
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      let nearest = 0;
      let bestD = 1e9;
      for (let i = 0; i < LANES; i++) {
        const d = Math.abs(laneX(i) - px);
        if (d < bestD) { bestD = d; nearest = i; }
      }
      hitLane(nearest);
    };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', onDown);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        songT += dt;
        bpm = Math.min(160, 100 + Math.floor(songT / 15) * 8);
        const beat = 60 / bpm;

        // spawn patterns
        nextSpawn -= dt;
        if (nextSpawn <= 0) {
          measure++;
          // rhythmic pattern: on each beat of a 4-beat bar
          const pattern = measure % 8;
          const lanesForBeat: number[] =
            pattern === 0 ? [0, 3] :
            pattern === 1 ? [1] :
            pattern === 2 ? [2, 1] :
            pattern === 3 ? [0, 1, 2, 3] :
            pattern === 4 ? [3] :
            pattern === 5 ? [0, 2] :
            pattern === 6 ? [1, 3] :
            [2];
          for (const ln of lanesForBeat) {
            notes.push({ lane: ln, t: songT + 1.6, hit: false });
          }
          nextSpawn = beat;
        }

        // approach + miss
        for (const n of notes) {
          if (!n.hit && songT > n.t + 0.22) {
            n.hit = true;
            combo = 0;
            lives--;
            shake = 8;
            audio.beep(120, 0.1, 'sawtooth', 0.04);
            floats.push({ x: laneX(n.lane), y: HIT_Y - 20, text: 'MISS', life: 0.5, col: '#f43f5e' });
            if (lives <= 0) {
              ended = true;
              if (score > best) { best = score; bestScore.submit('idol-island', score); }
              hooks.onScore(score);
              hooks.onEnd(score);
              break;
            }
          }
        }
        notes = notes.filter((n) => songT < n.t + 0.5 && !(n.hit && songT > n.t + 0.15));

        // clear hit notes shortly after
        // (handled by filter above)

        for (let i = 0; i < LANES; i++) flash[i] = Math.max(0, flash[i] - dt);

        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 36 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);

        // song ends after ~90s
        if (songT > 90) {
          ended = true;
          score += lives * 50;
          if (score > best) { best = score; bestScore.submit('idol-island', score); }
          hooks.onScore(score);
          hooks.onEnd(score);
        }
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#2e1065');
        bg.addColorStop(1, '#701a75');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // stage lights
        for (let i = 0; i < LANES; i++) {
          const x = laneX(i);
          ctx.fillStyle = flash[i] > 0
            ? 'rgba(253,224,71,.35)'
            : 'rgba(15,23,42,.45)';
          ctx.fillRect(x - 36, 60, 72, H - 140);
          // beat line
          ctx.strokeStyle = flash[i] > 0 ? '#fde047' : 'rgba(226,232,240,.4)';
          ctx.lineWidth = flash[i] > 0 ? 5 : 3;
          ctx.beginPath();
          ctx.moveTo(x - 40, HIT_Y);
          ctx.lineTo(x + 40, HIT_Y);
          ctx.stroke();
          // key label
          ctx.fillStyle = 'rgba(226,232,240,.7)';
          ctx.font = '700 16px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(['D', 'F', 'J', 'K'][i], x, HIT_Y + 30);
        }

        // notes falling toward hit line
        for (const n of notes) {
          const timeLeft = n.t - songT;
          if (timeLeft < -0.25 || timeLeft > 2) continue;
          const progress = 1 - timeLeft / 1.6; // 0 far, 1 at hit
          const y = 70 + progress * (HIT_Y - 70);
          const x = laneX(n.lane);
          const col = n.hit ? 'rgba(148,163,184,.35)' : '#22d3ee';
          ctx.fillStyle = col;
          ctx.shadowColor = n.hit ? 'transparent' : '#67e8f9';
          ctx.shadowBlur = n.hit ? 0 : 14;
          ctx.beginPath();
          ctx.roundRect?.(x - 32, y - 12, 64, 24, 8);
          ctx.fill();
          ctx.shadowBlur = 0;
          if (!n.hit && timeLeft < 0.12) {
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.roundRect?.(x - 34, y - 14, 68, 28, 9);
            ctx.stroke();
          }
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill();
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

        ctx.fillStyle = '#fff';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = combo > 4 ? '#fde047' : 'rgba(255,255,255,.75)';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`COMBO ${combo} · ${bpm} BPM`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = lives <= 2 ? '#f43f5e' : 'rgba(255,255,255,.85)';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText('♥'.repeat(Math.max(0, lives)), W - 18, 32);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,.45)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#701a75';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Combo: ${combo} Lives: ${lives}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('IDOL ISLAND', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('D F J K or tap lanes when the tile hits the line · build combos · don’t miss', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.75)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Encore Over — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `Best combo ${maxCombo} · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', key);
        canvas.removeEventListener('pointerdown', onDown);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (!started) { if (action === 'jump') started = true; return; }
        if (ended) { if (action === 'jump') reset(); return; }
        if (action === 'left') hitLane(0);
        else if (action === 'right') hitLane(3);
        else if (action === 'jump') hitLane(1);
      }
    };
  }
};
export default engine;
