import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Slot Royale — original GameVerse Studio reel-spin luck game.
   Virtual chips only; match symbols across 3 reels for payouts.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

const SYMBOLS = ['7', '★', '♦', '♣', '♥', '♠'];
const WEIGHTS = [4, 8, 12, 14, 16, 16]; // sum 70
const TOTAL_W = WEIGHTS.reduce((a, b) => a + b, 0);
const PAYOUTS: Record<string, number> = {
  '777': 80,
  '★★★': 40,
  '♦♦♦': 25,
  '♣♣♣': 18,
  '♥♥♥': 14,
  '♠♠♠': 10
};

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let chips = 500, wager = 10;
    let reels = ['7', '★', '♦'];
    let spinning = false, spinT = 0, settleOrder = [0, 1, 2];
    let resultText = '', resultCol = '#94a3b8';
    let best = bestScore.get('slot-royale');
    let spins = 0, biggest = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, celebrate = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const pick = () => {
      let r = Math.random() * TOTAL_W;
      for (let i = 0; i < SYMBOLS.length; i++) {
        r -= WEIGHTS[i];
        if (r <= 0) return SYMBOLS[i];
      }
      return SYMBOLS[SYMBOLS.length - 1];
    };

    const reset = () => {
      chips = 500; wager = 10;
      reels = ['7', '★', '♦'];
      spinning = false; spinT = 0;
      resultText = ''; resultCol = '#94a3b8';
      spins = 0; biggest = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; celebrate = 0;
      particles = []; floats = [];
      hooks.onScore(0);
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 60 + (i % 4) * 40;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45, col });
      }
      if (particles.length > 160) particles.splice(0, particles.length - 160);
    };

    const spin = () => {
      if (spinning || chips < wager || ended || paused || !started) {
        if (chips < wager && !spinning) {
          resultText = 'Not enough chips — lower wager';
          resultCol = '#f43f5e';
          audio.beep(180, 0.12, 'square', 0.04);
        }
        return;
      }
      chips -= wager;
      spinning = true;
      spinT = 1.15;
      settleOrder = [0, 1, 2].sort(() => Math.random() - 0.5);
      resultText = '';
      spins++;
      audio.beep(300, 0.06, 'sawtooth', 0.035);
      hooks.onScore(chips);
    };

    const settle = () => {
      spinning = false;
      const key = reels.join('');
      const mult = PAYOUTS[key];
      if (mult) {
        const win = wager * mult;
        chips += win;
        biggest = Math.max(biggest, win);
        resultText = `JACKPOT ×${mult}  +${win} chips`;
        resultCol = '#fde047';
        celebrate = 1.1;
        shake = 12;
        audio.chord([523, 659, 784, 1047], 0.18, 'triangle', 0.055);
        for (let i = 0; i < 3; i++) burst(W / 2 + (i - 1) * 70, H / 2 - 40, '#fde047', 16);
        floats.push({ x: W / 2, y: H / 2 - 60, text: `+${win}`, life: 1, col: '#fde047' });
      } else if (reels[0] === reels[1] || reels[1] === reels[2] || reels[0] === reels[2]) {
        const win = wager * 2;
        chips += win;
        resultText = `Pair  +${win} chips`;
        resultCol = '#34d399';
        audio.beep(660, 0.1, 'triangle', 0.045);
        floats.push({ x: W / 2, y: H / 2 - 40, text: `+${win}`, life: 0.8, col: '#34d399' });
      } else {
        resultText = `No match  −${wager}`;
        resultCol = '#94a3b8';
        audio.beep(200, 0.1, 'square', 0.035);
      }
      hooks.onScore(chips);
      if (chips > best) { best = chips; bestScore.submit('slot-royale', chips); }
      if (chips < 5) {
        // bankruptcy → end
        ended = true;
        hooks.onScore(chips);
        hooks.onEnd(spins);
      }
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === ' ' || e.key === 'Enter') { spin(); e.preventDefault?.(); }
      if (e.key === 'ArrowUp') wager = Math.min(100, wager + 10);
      if (e.key === 'ArrowDown') wager = Math.max(5, Math.min(wager, chips));
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      const rect = canvas.getBoundingClientRect();
      const py = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      if (py > H - 90) {
        // bottom bar: left = wager down, right = wager up, center = spin
        const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
        if (px < W * 0.28) wager = Math.max(5, wager - 10);
        else if (px > W * 0.72) wager = Math.min(100, wager + 10);
        else spin();
      } else spin();
    };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', onDown);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (celebrate > 0) celebrate -= dt;
        if (spinning) {
          spinT -= dt;
          // scramble reels
          for (let i = 0; i < 3; i++) {
            if (spinT < 0.55 - settleOrder.indexOf(i) * 0.2) {
              // settled already keep
            } else {
              reels[i] = pick();
            }
          }
          // settle each
          for (let i = 0; i < 3; i++) {
            const settleAt = 0.55 - settleOrder.indexOf(i) * 0.2;
            if (spinT <= settleAt && spinT > settleAt - 0.05) {
              reels[i] = pick();
              audio.beep(400 + i * 80, 0.05, 'triangle', 0.04);
            }
          }
          if (spinT <= 0) {
            for (let i = 0; i < 3; i++) reels[i] = pick();
            settle();
          }
        }
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 36 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 55) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#1e1b4b');
        bg.addColorStop(1, '#4c1d95');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // marquee
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 34px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = celebrate > 0 ? 30 : 12;
        ctx.fillText('SLOT ROYALE', W / 2, 64);
        ctx.shadowBlur = 0;

        // cabinet
        const cabX = W / 2 - 170, cabY = 90, cabW = 340, cabH = 160;
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect?.(cabX, cabY, cabW, cabH, 16);
        ctx.fill();
        ctx.stroke();

        for (let i = 0; i < 3; i++) {
          const rx = cabX + 24 + i * 104;
          const ry = cabY + 24;
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(rx, ry, 92, 112);
          // payline
          ctx.strokeStyle = celebrate > 0 ? '#34d399' : 'rgba(148,163,184,.35)';
          ctx.lineWidth = 2;
          ctx.strokeRect(rx + 4, ry + 36, 84, 40);
          // symbol
          ctx.fillStyle = reels[i] === '7' ? '#f43f5e' : reels[i] === '★' ? '#fde047' : '#e2e8f0';
          ctx.font = 'bold 48px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          if (spinning) {
            ctx.globalAlpha = 0.6 + Math.sin(elapsed * 30 + i) * 0.4;
          }
          ctx.fillText(reels[i], rx + 46, ry + 56);
          ctx.globalAlpha = 1;
        }

        // result
        if (resultText) {
          ctx.fillStyle = resultCol;
          ctx.font = 'bold 20px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(resultText, W / 2, cabY + cabH + 36);
        }

        // chips + wager
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 20px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`CHIPS ${chips}`, 24, 44);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#fde047';
        ctx.fillText(`BET ${wager}`, W - 24, 44);

        // controls bar
        ctx.fillStyle = 'rgba(15,23,42,.85)';
        ctx.fillRect(0, H - 80, W, 80);
        ctx.fillStyle = '#64748b';
        ctx.font = '600 14px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('▼ BET −', 30, H - 40);
        ctx.textAlign = 'right';
        ctx.fillText('BET + ▲', W - 30, H - 40);
        // spin button
        const inSpin = !spinning && chips >= wager && !ended;
        ctx.fillStyle = inSpin ? '#22c55e' : '#475569';
        ctx.shadowColor = inSpin ? '#22c55e' : 'transparent';
        ctx.shadowBlur = inSpin ? 16 : 0;
        ctx.beginPath();
        ctx.roundRect?.(W / 2 - 70, H - 64, 140, 48, 24);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(spinning ? '…' : 'SPIN', W / 2, H - 40);

        // stats
        ctx.fillStyle = 'rgba(148,163,184,.7)';
        ctx.font = '600 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`Spins ${spins} · Best ${best} · Top win ${biggest}`, W / 2, 86);

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.45);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 28px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(f.text, f.x, f.y);
        }
        ctx.globalAlpha = 1;

        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 86);
        ctx.restore();
      } else {
        ctx.fillStyle = '#4c1d95';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Chips: ${chips} Bet: ${wager} Reels: ${reels.join(' ')}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.75)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('SLOT ROYALE', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Virtual chips only · space to spin · adjust bet with ▲▼ · match 3 to win', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.78)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Out of Chips — ${spins} spins` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `Best bank ${best} · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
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
        if (action === 'jump') spin();
        else if (action === 'right') wager = Math.min(100, wager + 10);
        else if (action === 'left') wager = Math.max(5, wager - 10);
      }
    };
  }
};
export default engine;
