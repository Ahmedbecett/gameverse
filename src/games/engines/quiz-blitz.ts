import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Quiz Blitz — original GameVerse Studio trivia arcade.
   Timed multiple-choice rounds across categories, streak multiplier, 10 questions.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Q = { q: string; a: string[]; correct: number; cat: string };

// Built-in general-knowledge bank (original phrasing)
const QUESTIONS: Q[] = [
  { q: 'Which planet is known as the Red Planet?', a: ['Venus', 'Mars', 'Jupiter', 'Saturn'], correct: 1, cat: 'Space' },
  { q: 'What is the largest ocean on Earth?', a: ['Atlantic', 'Indian', 'Arctic', 'Pacific'], correct: 3, cat: 'Earth' },
  { q: 'How many bones are in an adult human body?', a: ['186', '206', '226', '246'], correct: 1, cat: 'Body' },
  { q: 'What gas do plants absorb for photosynthesis?', a: ['Oxygen', 'Nitrogen', 'Carbon dioxide', 'Hydrogen'], correct: 2, cat: 'Science' },
  { q: 'Which instrument has 88 keys?', a: ['Violin', 'Piano', 'Flute', 'Harp'], correct: 1, cat: 'Music' },
  { q: 'What is the capital of Japan?', a: ['Osaka', 'Kyoto', 'Tokyo', 'Nagoya'], correct: 2, cat: 'Geo' },
  { q: 'How many minutes are in a full day?', a: ['1200', '1320', '1440', '1600'], correct: 2, cat: 'Math' },
  { q: 'Which animal is the tallest?', a: ['Elephant', 'Giraffe', 'Rhino', 'Camel'], correct: 1, cat: 'Nature' },
  { q: 'What is H₂O commonly called?', a: ['Salt', 'Water', 'Sugar', 'Acid'], correct: 1, cat: 'Science' },
  { q: 'How many sides does a hexagon have?', a: ['5', '6', '7', '8'], correct: 1, cat: 'Math' },
  { q: 'Which sea is the saltiest?', a: ['Baltic', 'Dead Sea', 'Coral', 'Bering'], correct: 1, cat: 'Earth' },
  { q: 'Who painted the Mona Lisa?', a: ['Van Gogh', 'Picasso', 'Da Vinci', 'Monet'], correct: 2, cat: 'Art' },
  { q: 'What is the boiling point of water at sea level in °C?', a: ['90', '100', '110', '120'], correct: 1, cat: 'Science' },
  { q: 'Which continent is the Sahara Desert on?', a: ['Asia', 'Africa', 'Australia', 'S. America'], correct: 1, cat: 'Geo' },
  { q: 'How many players are on a soccer team?', a: ['9', '10', '11', '12'], correct: 2, cat: 'Sports' },
  { q: 'What is the chemical symbol for gold?', a: ['Go', 'Gd', 'Au', 'Ag'], correct: 2, cat: 'Science' },
  { q: 'Which language has the most native speakers?', a: ['English', 'Hindi', 'Spanish', 'Mandarin'], correct: 3, cat: 'Lang' },
  { q: 'What year did Apollo 11 land on the Moon?', a: ['1965', '1969', '1972', '1975'], correct: 1, cat: 'History' },
  { q: 'How many degrees are in a triangle\'s angles sum?', a: ['90', '180', '270', '360'], correct: 1, cat: 'Math' },
  { q: 'Which blood type is the universal donor?', a: ['A', 'B', 'AB', 'O'], correct: 3, cat: 'Body' },
  { q: 'What is the largest land animal?', a: ['Hippo', 'Elephant', 'Rhino', 'Giraffe'], correct: 1, cat: 'Nature' },
  { q: 'Which planet has the most moons (known)?', a: ['Jupiter', 'Saturn', 'Uranus', 'Neptune'], correct: 1, cat: 'Space' },
  { q: 'How many strings does a standard guitar have?', a: ['4', '5', '6', '7'], correct: 2, cat: 'Music' },
  { q: 'What is the longest river in the world?', a: ['Amazon', 'Nile', 'Yangtze', 'Mississippi'], correct: 1, cat: 'Earth' },
  { q: 'Which country hosted the 2016 Olympics?', a: ['China', 'UK', 'Brazil', 'Japan'], correct: 2, cat: 'Sports' },
  { q: 'What is the speed of light approx in km/s?', a: ['150k', '300k', '450k', '600k'], correct: 1, cat: 'Science' },
  { q: 'How many days in a leap year?', a: ['364', '365', '366', '367'], correct: 2, cat: 'Math' },
  { q: 'Which organ pumps blood?', a: ['Liver', 'Lung', 'Heart', 'Kidney'], correct: 2, cat: 'Body' },
  { q: 'What does DNA stand for?', a: ['Dynamic Nucleic Acid', 'Deoxyribonucleic Acid', 'Dual Nuclear Atom', 'Deep Neural Array'], correct: 1, cat: 'Science' },
  { q: 'Which metal is liquid at room temp?', a: ['Lead', 'Mercury', 'Zinc', 'Tin'], correct: 1, cat: 'Science' }
];

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let deck: Q[] = [];
    let qi = 0, score = 0, best = bestScore.get('quiz-blitz');
    let streak = 0, correct = 0, timeLeft = 12, maxTime = 12;
    let selected = -1, lockT = 0, reveal = false;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];
    const ROUNDS = 10;

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 30;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 140) particles.splice(0, particles.length - 140);
    };

    const shuffle = <T,>(arr: T[]): T[] => {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };

    const reset = () => {
      deck = shuffle(QUESTIONS).slice(0, ROUNDS);
      qi = 0; score = 0; streak = 0; correct = 0;
      timeLeft = maxTime; selected = -1; lockT = 0; reveal = false;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0;
      particles = []; floats = [];
      hooks.onScore(0);
    };

    const endRun = () => {
      ended = true;
      const acc = correct / ROUNDS;
      score += Math.round(acc * 400);
      audio.chord(acc > 0.6 ? [523, 659, 784] : [330, 262, 196], 0.18, acc > 0.6 ? 'triangle' : 'sawtooth', 0.05);
      if (score > best) { best = score; bestScore.submit('quiz-blitz', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const answer = (i: number) => {
      if (!started || paused || ended || reveal || lockT > 0) return;
      audio.unlock();
      selected = i;
      reveal = true;
      lockT = 0.9;
      const q = deck[qi];
      if (i === q.correct) {
        correct++;
        streak++;
        const pts = 50 + Math.min(100, streak * 15) + Math.floor(timeLeft * 5);
        score += pts;
        audio.chord([660, 880, 1100], 0.1, 'triangle', 0.05);
        floats.push({ x: W / 2, y: H / 2, text: `+${pts}${streak > 1 ? ` x${streak}` : ''}`, life: 0.9, col: '#fde047' });
        burst(W / 2, H / 2 - 40, '#34d399', 18);
      } else {
        streak = 0;
        audio.beep(180, 0.14, 'sawtooth', 0.05, 100);
        shake = 8;
        floats.push({ x: W / 2, y: H / 2, text: `Answer: ${q.a[q.correct]}`, life: 1.1, col: '#f43f5e' });
      }
      hooks.onScore(score);
    };

    const nextQ = () => {
      qi++;
      selected = -1;
      reveal = false;
      lockT = 0;
      timeLeft = maxTime;
      if (qi >= ROUNDS) endRun();
      else hooks.onScore(score);
    };

    const onPointer = (e: PointerEvent) => {
      if (e.type !== 'pointerdown') return;
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused || reveal) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const py = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      for (let i = 0; i < 4; i++) {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const bx = 40 + col * (W / 2 - 20);
        const by = H / 2 + 10 + row * 80;
        const bw = W / 2 - 60;
        const bh = 70;
        if (px > bx && px < bx + bw && py > by && py < by + bh) {
          answer(i);
          return;
        }
      }
    };
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      const n = Number(e.key);
      if (n >= 1 && n <= 4) answer(n - 1);
      if ((e.key === ' ' || e.key === 'Enter') && reveal) nextQ();
    };
    canvas.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (lockT > 0) {
          lockT -= dt;
          if (lockT <= 0) nextQ();
        } else if (!reveal) {
          timeLeft -= dt;
          if (timeLeft <= 0) {
            timeLeft = 0;
            // timeout = wrong
            selected = -1;
            reveal = true;
            lockT = 0.9;
            streak = 0;
            audio.beep(140, 0.16, 'sawtooth', 0.05, 80);
            shake = 8;
            floats.push({ x: W / 2, y: H / 2, text: `Time! ${deck[qi].a[deck[qi].correct]}`, life: 1.1, col: '#f43f5e' });
            hooks.onScore(score);
          }
        }
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 36 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0a0618');
        bg.addColorStop(1, '#141033');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        const q = deck[Math.min(qi, deck.length - 1)];
        if (q) {
          // category badge
          ctx.fillStyle = 'rgba(34,211,238,.2)';
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(W / 2 - 70, 48, 140, 30, 15) : ctx.rect(W / 2 - 70, 48, 140, 30);
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#22d3ee';
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(q.cat.toUpperCase(), W / 2, 64);

          // question
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 20px system-ui, sans-serif';
          ctx.textBaseline = 'alphabetic';
          // wrap
          const words = q.q.split(' ');
          let line = '';
          let ly = 120;
          for (const w of words) {
            const test = line ? line + ' ' + w : w;
            if (ctx.measureText(test).width > W - 80) {
              ctx.fillText(line, W / 2, ly);
              line = w;
              ly += 30;
            } else line = test;
          }
          ctx.fillText(line, W / 2, ly);

          // answers
          for (let i = 0; i < 4; i++) {
            const col = i % 2;
            const row = Math.floor(i / 2);
            const bx = 40 + col * (W / 2 - 20);
            const by = H / 2 + 10 + row * 80;
            const bw = W / 2 - 60;
            const bh = 70;
            let fill = 'rgba(15,23,42,.9)';
            let stroke = 'rgba(148,163,184,.5)';
            let textCol = '#e2e8f0';
            if (reveal) {
              if (i === q.correct) {
                fill = 'rgba(52,211,153,.25)';
                stroke = '#34d399';
                textCol = '#34d399';
              } else if (i === selected) {
                fill = 'rgba(244,63,94,.25)';
                stroke = '#f43f5e';
                textCol = '#f43f5e';
              }
            } else if (selected === i) {
              fill = 'rgba(34,211,238,.15)';
              stroke = '#22d3ee';
            }
            ctx.fillStyle = fill;
            ctx.strokeStyle = stroke;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(bx, by, bw, bh, 12) : ctx.rect(bx, by, bw, bh);
            ctx.fill(); ctx.stroke();
            ctx.fillStyle = textCol;
            ctx.font = '700 16px system-ui, sans-serif';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(`${i + 1}. ${q.a[i]}`, bx + 16, by + bh / 2);
          }
        }

        // timer bar
        ctx.fillStyle = 'rgba(148,163,184,.25)';
        ctx.fillRect(40, H - 70, W - 80, 14);
        const tCol = timeLeft > 5 ? '#22d3ee' : timeLeft > 2 ? '#fde047' : '#f43f5e';
        ctx.fillStyle = tCol;
        ctx.fillRect(40, H - 70, (W - 80) * (timeLeft / maxTime), 14);

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
          ctx.fillStyle = f.col;
          ctx.font = 'bold 22px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(f.text, f.x, f.y);
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`SCORE ${score}`, 40, 36);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`Q ${Math.min(qi + 1, ROUNDS)}/${ROUNDS}`, W / 2, 36);
        ctx.textAlign = 'right';
        ctx.fillStyle = streak > 1 ? '#fde047' : '#94a3b8';
        ctx.fillText(`STREAK ${streak} · ${correct}✓`, W - 40, 36);
        if (reveal) {
          ctx.textAlign = 'center';
          ctx.fillStyle = '#94a3b8';
          ctx.font = '13px system-ui, sans-serif';
          ctx.fillText('Space / tap to continue', W / 2, H - 40);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#141033';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('QUIZ BLITZ', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('10 questions · keys 1-4 or tap · beat the 12s timer · streak bonus', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `${correct}/${ROUNDS} correct — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Space / Restart for another blitz' : 'Press P or Pause to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        canvas.removeEventListener('pointerdown', onPointer);
        window.removeEventListener('keydown', key);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (down && action === 'jump') {
          if (!started) started = true;
          else if (reveal) nextQ();
        }
      }
    };
  }
};
export default engine;
