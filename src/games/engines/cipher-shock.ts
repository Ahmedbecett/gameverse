import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Cipher Shock — original GameVerse Studio lightning math duel.
   Solve the equation before the charge bar empties; streaks multiply.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Choice = { label: string; correct: boolean };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let prompt = '';
    let choices: Choice[] = [];
    let selected = -1;
    let charge = 1;
    let score = 0, best = bestScore.get('cipher-shock');
    let streak = 0, bestStreak = 0, level = 1, solved = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, flash = 0, lockT = 0;
    let lives = 3;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const makePuzzle = () => {
      const ops = level < 3 ? ['+', '-'] : level < 5 ? ['+', '-', '×'] : ['+', '-', '×', '÷'];
      const op = ops[(Math.random() * ops.length) | 0];
      let a = 1 + ((Math.random() * (10 + level * 2)) | 0);
      let b = 1 + ((Math.random() * (8 + level)) | 0);
      if (op === '÷') {
        b = 2 + ((Math.random() * 8) | 0);
        a = b * (1 + ((Math.random() * 9) | 0));
      }
      if (op === '-' && a < b) [a, b] = [b, a];
      const ans =
        op === '+' ? a + b :
        op === '-' ? a - b :
        op === '×' ? a * b :
        a / b;
      prompt = `${a} ${op} ${b} = ?`;
      const set = new Set<number>([ans]);
      for (let guard = 0; set.size < 4 && guard < 40; guard++) {
        const delta = (((Math.random() * 20) | 0) - 10) + (guard % 2 === 0 ? 0 : guard);
        const wrong = ans + (delta === 0 ? 3 + guard : delta);
        if (Number.isInteger(ans) || Math.abs(wrong - ans) > 0.5) set.add(Number.isInteger(ans) ? Math.round(wrong) : Math.round(wrong * 10) / 10);
      }
      while (set.size < 4) set.add(ans + set.size + 1);
      const labels = [...set].map((n) => String(n)).sort(() => Math.random() - 0.5);
      choices = labels.map((label) => ({ label, correct: Number(label) === ans }));
      // ensure one correct exists
      if (!choices.some((c) => c.correct)) {
        choices[0] = { label: String(ans), correct: true };
      }
      selected = -1;
      lockT = 0;
      charge = 1;
    };

    const reset = () => {
      score = 0; streak = 0; bestStreak = 0; level = 1; solved = 0; lives = 3;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; flash = 0;
      particles = []; floats = [];
      makePuzzle();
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

    const answer = (idx: number) => {
      if (ended || paused || !started || lockT > 0 || idx < 0 || idx >= choices.length) return;
      selected = idx;
      lockT = 0.7;
      if (choices[idx].correct) {
        streak++;
        bestStreak = Math.max(bestStreak, streak);
        solved++;
        const pts = 50 + streak * 15 + level * 10;
        score += pts;
        flash = 0.3;
        burst(W / 2, H * 0.38, '#fde047', 20);
        audio.chord([523, 659, 784], 0.12, 'triangle', 0.05);
        floats.push({ x: W / 2, y: H * 0.32, text: `+${pts}`, life: 0.7, col: '#fde047' });
        hooks.onScore(score);
        if (solved % 5 === 0) {
          level++;
          audio.chord([659, 784, 988], 0.1, 'triangle', 0.045);
          floats.push({ x: W / 2, y: 60, text: `LEVEL ${level}`, life: 1, col: '#a855f7' });
        }
      } else {
        streak = 0;
        lives--;
        shake = 12;
        burst(W / 2, H * 0.38, '#f43f5e', 16);
        audio.chord([300, 220, 150], 0.14, 'sawtooth', 0.05);
        floats.push({ x: W / 2, y: H * 0.32, text: 'SHOCK!', life: 0.7, col: '#f43f5e' });
        hooks.onScore(score);
        if (lives <= 0) {
          ended = true;
          if (score > best) { best = score; bestScore.submit('cipher-shock', score); }
          hooks.onScore(score);
          hooks.onEnd(score);
        }
      }
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (['1', '2', '3', '4'].includes(e.key)) {
        answer(Number(e.key) - 1);
        e.preventDefault?.();
      }
      if (e.key === 'ArrowLeft') answer(0);
      if (e.key === 'ArrowRight') answer(3);
      if (e.key === 'ArrowUp') answer(1);
      if (e.key === 'ArrowDown') answer(2);
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const py = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      // 2x2 grid of choices
      if (py > H * 0.48 && py < H * 0.88) {
        const col = px < W / 2 ? 0 : 1;
        const row = py < H * 0.68 ? 0 : 1;
        answer(row * 2 + col);
      }
    };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', onDown);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        flash = Math.max(0, flash - dt);

        if (lockT > 0) {
          lockT -= dt;
          if (lockT <= 0 && !ended) makePuzzle();
        } else {
          // charge drain — faster at higher levels
          charge -= dt * (0.12 + level * 0.03);
          if (charge <= 0) {
            charge = 0;
            streak = 0;
            lives--;
            shake = 14;
            burst(W / 2, H * 0.38, '#a855f7', 22);
            audio.chord([220, 165, 110], 0.16, 'sawtooth', 0.05);
            floats.push({ x: W / 2, y: H * 0.32, text: 'OVERLOAD', life: 0.8, col: '#a855f7' });
            if (lives <= 0) {
              ended = true;
              if (score > best) { best = score; bestScore.submit('cipher-shock', score); }
              hooks.onScore(score);
              hooks.onEnd(score);
            } else {
              makePuzzle();
              hooks.onScore(score);
            }
          }
        }

        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 34 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 55) * shake * 0.4);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, flash > 0 ? '#422006' : '#0f172a');
        bg.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        // lightning bolts ambient
        ctx.strokeStyle = `rgba(253,224,71,${0.15 + Math.sin(elapsed * 8) * 0.08})`;
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          let x = 80 + i * 240;
          let y = 20;
          ctx.moveTo(x, y);
          for (let s = 0; s < 6; s++) {
            x += (Math.random() - 0.5) * 40;
            y += 30 + Math.random() * 20;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }

        // charge bar
        ctx.fillStyle = 'rgba(15,23,42,.85)';
        ctx.fillRect(40, 50, W - 80, 28);
        const cCol = charge > 0.5 ? '#22c55e' : charge > 0.25 ? '#f59e0b' : '#f43f5e';
        ctx.fillStyle = cCol;
        ctx.shadowColor = cCol;
        ctx.shadowBlur = 14;
        ctx.fillRect(44, 54, (W - 88) * charge, 20);
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('CHARGE', W / 2, 64);

        // prompt
        ctx.fillStyle = flash > 0 ? '#fde047' : '#fff';
        ctx.font = 'bold 42px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.shadowColor = flash > 0 ? '#facc15' : '#22d3ee';
        ctx.shadowBlur = flash > 0 ? 24 : 12;
        ctx.fillText(prompt, W / 2, H * 0.38);
        ctx.shadowBlur = 0;

        // choices 2x2
        for (let i = 0; i < 4; i++) {
          const col = i % 2;
          const row = (i / 2) | 0;
          const x = col === 0 ? 50 : W / 2 + 10;
          const y = H * 0.48 + row * (H * 0.2);
          const w = W / 2 - 60;
          const h = H * 0.17;
          let fill = 'rgba(30,41,59,.9)';
          let stroke = 'rgba(100,116,139,.7)';
          if (selected === i && lockT > 0) {
            if (choices[i]?.correct) {
              fill = 'rgba(22,163,74,.85)';
              stroke = '#22c55e';
            } else {
              fill = 'rgba(190,18,30,.85)';
              stroke = '#f43f5e';
            }
          }
          ctx.fillStyle = fill;
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect?.(x, y, w, h, 14);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 32px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(choices[i]?.label ?? '?', x + w / 2, y + h / 2);
          // key hint
          ctx.fillStyle = 'rgba(148,163,184,.7)';
          ctx.font = '700 13px system-ui, sans-serif';
          ctx.fillText(String(i + 1), x + 22, y + 18);
        }

        // HUD
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = streak > 1 ? '#fde047' : '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`STREAK ${streak} · LVL ${level} · ${solved} SOLVED`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = lives <= 1 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText('♥'.repeat(Math.max(0, lives)), W - 18, 32);

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.7);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 20px system-ui, sans-serif';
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
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Prompt: ${prompt} Score: ${score} Lives: ${lives}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.75)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('CIPHER SHOCK', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Answer with 1-4 keys or tap · solve before charge empties · streaks multiply', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.78)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Circuit Blown — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `Best streak ${bestStreak} · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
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
        if (action === 'left') answer(0);
        else if (action === 'right') answer(3);
        else if (action === 'jump') answer(1);
      }
    };
  }
};
export default engine;
