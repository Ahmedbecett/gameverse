import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Tap Temple — original GameVerse Studio reaction temple.
   Strike the glowing rune when the ring closes; miss and lose a life.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    const CX = W / 2, CY = H / 2 + 10;
    const R = 110;

    let ring = 0;           // 0..1 progress toward perfect
    let ringDir = 1;
    let ringSpeed = 0.9;
    let lives = 3, score = 0, best = bestScore.get('tap-temple');
    let streak = 0, level = 1, hits = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, flash = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];
    let lastQuality = '';

    const reset = () => {
      ring = 0; ringDir = 1; ringSpeed = 0.9;
      lives = 3; score = 0; streak = 0; level = 1; hits = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; flash = 0;
      particles = []; floats = [];
      lastQuality = '';
      hooks.onScore(0);
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 60 + (i % 4) * 40;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 160) particles.splice(0, particles.length - 160);
    };

    const strike = () => {
      if (ended || paused || !started) return;
      const d = Math.abs(ring - 0.5) * 2; // 0 perfect, 1 bad
      let pts = 0;
      if (d < 0.12) {
        pts = 100 + streak * 10;
        lastQuality = 'PERFECT';
        flash = 0.3;
        audio.chord([659, 784, 988], 0.1, 'triangle', 0.05);
        burst(CX, CY, '#fde047', 22);
      } else if (d < 0.28) {
        pts = 60 + streak * 5;
        lastQuality = 'GOOD';
        flash = 0.2;
        audio.beep(700, 0.08, 'triangle', 0.045);
        burst(CX, CY, '#22d3ee', 14);
      } else if (d < 0.45) {
        pts = 25;
        lastQuality = 'OK';
        audio.beep(480, 0.07, 'sine', 0.04);
        burst(CX, CY, '#94a3b8', 8);
      } else {
        lastQuality = 'MISS';
        lives--;
        streak = 0;
        shake = 12;
        audio.chord([300, 220, 150], 0.14, 'sawtooth', 0.05);
        burst(CX, CY, '#f43f5e', 16);
        floats.push({ x: CX, y: CY - 70, text: 'MISS', life: 0.7, col: '#f43f5e' });
        if (lives <= 0) {
          ended = true;
          if (score > best) { best = score; bestScore.submit('tap-temple', score); }
          hooks.onScore(score);
          hooks.onEnd(score);
          return;
        }
        hooks.onScore(score);
        // reset ring
        ring = 0;
        ringDir = 1;
        return;
      }
      streak++;
      hits++;
      score += pts;
      floats.push({ x: CX, y: CY - 70, text: `${lastQuality} +${pts}`, life: 0.7, col: lastQuality === 'PERFECT' ? '#fde047' : '#22d3ee' });
      hooks.onScore(score);
      if (hits % 8 === 0) {
        level++;
        ringSpeed = Math.min(2.2, 0.9 + level * 0.12);
        audio.chord([523, 659, 784], 0.12, 'triangle', 0.05);
        floats.push({ x: CX, y: 50, text: `LEVEL ${level}`, life: 1, col: '#a855f7' });
      }
      // reset ring for next
      ring = ringDir > 0 ? 0 : 1;
      ringDir = Math.random() < 0.5 ? 1 : -1;
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === ' ' || e.key === 'Enter') { strike(); e.preventDefault?.(); }
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      strike();
    };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', onDown);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        flash = Math.max(0, flash - dt);
        ring += ringDir * ringSpeed * dt;
        if (ring >= 1) { ring = 1; ringDir = -1; }
        if (ring <= 0) { ring = 0; ringDir = 1; }

        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 34 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#1c1917');
        bg.addColorStop(1, '#292524');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        // stone pattern
        ctx.strokeStyle = 'rgba(120,113,108,.3)';
        ctx.lineWidth = 1;
        for (let y = 0; y < H; y += 48) {
          for (let x = (y / 48) % 2 ? -40 : 0; x < W; x += 80) {
            ctx.strokeRect(x, y, 80, 48);
          }
        }

        // target rings
        ctx.strokeStyle = 'rgba(148,163,184,.4)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(CX, CY, R, 0, Math.PI * 2);
        ctx.stroke();
        // perfect zone
        const pa0 = -Math.PI / 2 - 0.12 * Math.PI;
        const pa1 = -Math.PI / 2 + 0.12 * Math.PI;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(CX, CY, R, pa0, pa1);
        ctx.stroke();
        // good zone
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(CX, CY, R, -Math.PI / 2 - 0.28 * Math.PI, -Math.PI / 2 - 0.12 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(CX, CY, R, -Math.PI / 2 + 0.12 * Math.PI, -Math.PI / 2 + 0.28 * Math.PI);
        ctx.stroke();

        // moving ring marker
        const ang = -Math.PI / 2 + (ring - 0.5) * Math.PI * 2;
        const mx = CX + Math.cos(ang) * R;
        const my = CY + Math.sin(ang) * R;
        ctx.fillStyle = '#fff';
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(mx, my, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // center temple rune
        ctx.fillStyle = flash > 0 ? '#fde047' : '#a855f7';
        ctx.shadowColor = flash > 0 ? '#facc15' : '#c084fc';
        ctx.shadowBlur = 24;
        ctx.beginPath();
        ctx.arc(CX, CY, 46, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 34px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('☉', CX, CY + 2);

        // streak
        if (streak > 2) {
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 18px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(`STREAK ${streak}`, CX, CY + R + 40);
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.7);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 18px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(f.text, f.x, f.y);
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`LEVEL ${level} · HITS ${hits}`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = lives <= 1 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText('♥'.repeat(Math.max(0, lives)), W - 18, 32);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#292524';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Lives: ${lives} Level: ${level}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.75)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('TAP TEMPLE', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Space / tap when the white marker hits the gold zone · streaks multiply', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.78)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Temple Silent — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${hits} hits · streak ${streak} · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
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
        if (action === 'jump') strike();
      }
    };
  }
};
export default engine;
