import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Word Wright — original GameVerse Studio daily-style word guess.
   Six tries, colour-coded feedback, streak scoring.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

/* Built-in answer pool (common 5-letter words) — no network. */
const WORDS = [
  'PLANT', 'BRICK', 'CLOUD', 'DRIVE', 'FROST', 'GHOST', 'HEART', 'IVORY',
  'JOLLY', 'KNIFE', 'LEMON', 'MANGO', 'NOBLE', 'OCEAN', 'PEARL', 'QUIET',
  'ROBOT', 'STONE', 'TIGER', 'UNITY', 'VIVID', 'WALTZ', 'YOUTH', 'ZEBRA',
  'ANGEL', 'BLOOM', 'CRANE', 'DANCE', 'EMBER', 'FLAME', 'GRAPE', 'HONEY'
];

const ROWS = 6;
const COLS = 5;

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let answer = 'PLANT';
    let board: string[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(''));
    let marks: ('correct' | 'present' | 'absent' | null)[][] =
      Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    let curRow = 0, curCol = 0;
    let streak = 0, bestStreak = 0, score = 0, best = bestScore.get('word-wright');
    let paused = false, ended = false, started = false, won = false;
    let shake = 0, elapsed = 0, revealT = 0;
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    const KEYS = 'QWERTYUIOPASDFGHJKLZXCVBNM'.split('');
    let keyStates: Record<string, 'correct' | 'present' | 'absent' | undefined> = {};

    const pickAnswer = () => WORDS[(Math.random() * WORDS.length) | 0];

    const reset = () => {
      answer = pickAnswer();
      board = Array.from({ length: ROWS }, () => Array(COLS).fill(''));
      marks = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
      curRow = 0; curCol = 0;
      score = 0;
      paused = false; ended = false; started = false; won = false;
      shake = 0; elapsed = 0; revealT = 0;
      floats = []; particles = [];
      keyStates = {};
      hooks.onScore(0);
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 35;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 150) particles.splice(0, particles.length - 150);
    };

    const grade = (guess: string): ('correct' | 'present' | 'absent')[] => {
      const res: ('correct' | 'present' | 'absent')[] = Array(COLS).fill('absent');
      const pool = answer.split('');
      for (let i = 0; i < COLS; i++) {
        if (guess[i] === answer[i]) {
          res[i] = 'correct';
          pool[i] = '';
        }
      }
      for (let i = 0; i < COLS; i++) {
        if (res[i] === 'correct') continue;
        const idx = pool.indexOf(guess[i]);
        if (idx >= 0) {
          res[i] = 'present';
          pool[idx] = '';
        }
      }
      return res;
    };

    const submit = () => {
      if (curCol < COLS || curRow >= ROWS) return;
      const guess = board[curRow].join('');
      const g = grade(guess);
      for (let i = 0; i < COLS; i++) {
        marks[curRow][i] = g[i];
        const prev = keyStates[guess[i]];
        if (g[i] === 'correct' || (g[i] === 'present' && prev !== 'correct')) {
          keyStates[guess[i]] = g[i];
        } else if (!prev) {
          keyStates[guess[i]] = g[i];
        }
      }
      revealT = 0.6;
      audio.beep(440, 0.08, 'triangle', 0.04);

      if (guess === answer) {
        won = true;
        streak++;
        bestStreak = Math.max(bestStreak, streak);
        const pts = 100 + (6 - curRow) * 40 + streak * 25;
        score += pts;
        floats.push({ x: W / 2, y: H / 2 - 40, text: `SOLVED +${pts}`, life: 1.2, col: '#34d399' });
        for (let c = 0; c < COLS; c++) {
          burst(cellX(c), cellY(curRow), '#34d399', 8);
        }
        audio.chord([523, 659, 784], 0.16, 'triangle', 0.05);
        hooks.onScore(score);
        setTimeout(() => {
          ended = true;
          if (score > best) { best = score; bestScore.submit('word-wright', score); }
          hooks.onScore(score);
          hooks.onEnd(score);
        }, 0);
      } else {
        curRow++;
        curCol = 0;
        if (curRow >= ROWS) {
          streak = 0;
          floats.push({ x: W / 2, y: H / 2 - 40, text: `ANSWER: ${answer}`, life: 1.5, col: '#f43f5e' });
          hooks.onScore(score);
          setTimeout(() => {
            ended = true;
            if (score > best) { best = score; bestScore.submit('word-wright', score); }
            hooks.onScore(score);
            hooks.onEnd(score);
          }, 0);
        } else {
          // small miss penalty none; passive score
          hooks.onScore(score);
        }
      }
    };

    const typeChar = (ch: string) => {
      if (ended || paused || !started || revealT > 0) return;
      if (curRow >= ROWS || curCol >= COLS) return;
      board[curRow][curCol] = ch;
      curCol++;
      audio.beep(600 + curCol * 30, 0.04, 'sine', 0.03);
    };
    const backspace = () => {
      if (ended || paused || !started || revealT > 0 || curCol <= 0) return;
      curCol--;
      board[curRow][curCol] = '';
      audio.beep(280, 0.04, 'square', 0.03);
    };

    const cellX = (c: number) => W / 2 - (COLS * 56) / 2 + c * 56 + 24;
    const cellY = (r: number) => 70 + r * 54 + 22;

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === 'Enter') { submit(); e.preventDefault?.(); return; }
      if (e.key === 'Backspace') { backspace(); e.preventDefault?.(); return; }
      if (/^[a-zA-Z]$/.test(e.key)) { typeChar(e.key.toUpperCase()); e.preventDefault?.(); }
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const py = ((e.clientY - rect.top) * H) / (rect.height || rect.height);

      // on-screen keyboard bottom
      if (py > H - 120) {
        const rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
        let y0 = H - 110;
        for (const row of rows) {
          const kw = Math.min(44, (W - 40) / row.length);
          const x0 = (W - row.length * (kw + 4)) / 2;
          if (py >= y0 && py <= y0 + 42) {
            for (let i = 0; i < row.length; i++) {
              if (px >= x0 + i * (kw + 4) && px <= x0 + i * (kw + 4) + kw) {
                typeChar(row[i]);
                return;
              }
            }
            // enter / back zones
            if (px < x0) { submit(); return; }
            if (px > x0 + row.length * (kw + 4)) { backspace(); return; }
          }
          y0 += 48;
        }
        // bottom control row
        if (py > y0 && py < y0 + 42) {
          submit();
        }
      }
    };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', onDown);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (revealT > 0) revealT = Math.max(0, revealT - dt);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 30 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0f172a');
        bg.addColorStop(1, '#1e293b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // title
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 22px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('WORD WRIGHT', W / 2, 36);

        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            const x = cellX(c), y = cellY(r);
            const ch = board[r][c];
            const mk = marks[r][c];
            let fill = 'rgba(30,41,59,.9)';
            let stroke = 'rgba(100,116,139,.6)';
            if (mk === 'correct') { fill = '#16a34a'; stroke = '#16a34a'; }
            else if (mk === 'present') { fill = '#ca8a04'; stroke = '#ca8a04'; }
            else if (mk === 'absent') { fill = '#334155'; stroke = '#334155'; }
            else if (r === curRow && ch) { stroke = '#22d3ee'; }
            else if (r === curRow && c === curCol) { stroke = '#64748b'; }
            ctx.fillStyle = fill;
            ctx.strokeStyle = stroke;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect?.(x - 22, y - 22, 44, 44, 6);
            ctx.fill();
            ctx.stroke();
            if (ch) {
              ctx.fillStyle = '#fff';
              ctx.font = 'bold 22px system-ui, sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(ch, x, y + 1);
            }
          }
        }

        // on-screen keys
        const rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
        let y0 = H - 110;
        for (const row of rows) {
          const kw = Math.min(44, (W - 40) / row.length);
          const x0 = (W - row.length * (kw + 4)) / 2;
          for (let i = 0; i < row.length; i++) {
            const st = keyStates[row[i]];
            ctx.fillStyle =
              st === 'correct' ? '#16a34a' :
              st === 'present' ? '#ca8a04' :
              st === 'absent' ? '#334155' : '#475569';
            ctx.beginPath();
            ctx.roundRect?.(x0 + i * (kw + 4), y0, kw, 42, 6);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.font = '700 14px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(row[i], x0 + i * (kw + 4) + kw / 2, y0 + 21);
          }
          y0 += 48;
        }
        // enter + back
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.roundRect?.(10, y0, 70, 40, 6);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('ENTER', 45, y0 + 20);
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.roundRect?.(W - 80, y0, 70, 40, 6);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillText('DEL', W - 45, y0 + 20);

        // HUD
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.fillText(`STREAK ${streak} · BEST ${bestStreak}`, 16, 36);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(`SCORE ${score}`, W - 16, 36);

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 22px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(f.text, f.x, f.y);
        }
        ctx.globalAlpha = 1;

        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 4);
        ctx.restore();
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Row: ${curRow + 1} Streak: ${streak}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.75)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('WORD WRIGHT', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Type or tap letters · ENTER to submit · green/yellow/grey feedback · 6 tries', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.78)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? (won ? `Solved — ${score}` : `Missed — ${answer}`) : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `Streak ${streak} · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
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
        if (action === 'jump') submit();
      }
    };
  }
};
export default engine;
