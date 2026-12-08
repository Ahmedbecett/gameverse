import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Rally Points — original GameVerse Studio basketball arcade.
   Hold to charge, release to shoot; wind/rim effects, streak multipliers,
   10-shot rounds with bonus balls. Headless-safe canvas/fx. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Ball = { x: number; y: number; vx: number; vy: number; live: boolean; scored: boolean; r: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    const RIM = { x: W - 170, y: 160, w: 70 };
    const BACK = { x: RIM.x + RIM.w + 8, y: 80, h: 110 };
    const BALL_R = 14;

    let ball: Ball = { x: 90, y: H - 80, vx: 0, vy: 0, live: false, scored: false, r: BALL_R };
    let power = 0, charging = false;
    let shots = 0, made = 0, score = 0, best = bestScore.get('rally-points');
    let streak = 0, comboT = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, aimA = -0.9;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const MAX_SHOTS = 10;
    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 60 + (i % 4) * 35;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45, col });
      }
      if (particles.length > 160) particles.splice(0, particles.length - 160);
    };

    const resetBall = () => {
      ball = { x: 90, y: H - 80, vx: 0, vy: 0, live: false, scored: false, r: BALL_R };
      power = 0; charging = false;
      aimA = -0.9;
    };

    const reset = () => {
      shots = 0; made = 0; score = 0; streak = 0; comboT = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0;
      particles = []; floats = [];
      resetBall();
      hooks.onScore(0);
    };

    const finish = () => {
      ended = true;
      const acc = made / MAX_SHOTS;
      score += Math.round(acc * 300);
      if (score > best) { best = score; bestScore.submit('rally-points', score); }
      audio.chord(acc > 0.6 ? [523, 659, 784] : [330, 262, 196], 0.18, acc > 0.6 ? 'triangle' : 'sawtooth', 0.05);
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const release = () => {
      if (!started || paused || ended || ball.live) return;
      audio.unlock();
      charging = false;
      const p = power;
      power = 0;
      if (p < 0.08) return;
      const speed = 420 + p * 480;
      ball.vx = Math.cos(aimA) * speed;
      ball.vy = Math.sin(aimA) * speed;
      ball.live = true;
      shots++;
      audio.beep(360, 0.08, 'square', 0.04, 520);
      hooks.onScore(score);
      if (shots >= MAX_SHOTS && !ball.live) finish();
    };

    const onPointer = (e: PointerEvent) => {
      audio.unlock();
      if (e.type === 'pointerup') { release(); return; }
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || W);
      const py = ((e.clientY - rect.top) * H) / (rect.height || H);
      aimA = Math.atan2(py - ball.y, px - ball.x);
      if (e.type === 'pointerdown' && !ball.live) {
        charging = true;
        power = 0.15;
      }
    };
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      if (ended && down && (e.key === ' ' || e.key === 'Enter')) { reset(); return; }
      if (!started && down) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (down && (e.key === 'p' || e.key === 'P')) { paused = !paused; return; }
      if (e.key === ' ' || e.key === 'Enter') {
        if (down) { if (!ball.live) { charging = true; power = Math.max(power, 0.15); } }
        else release();
        e.preventDefault?.();
      }
      if (down && e.key === 'ArrowUp') aimA = Math.max(-1.45, aimA - 0.06);
      if (down && e.key === 'ArrowDown') aimA = Math.min(-0.2, aimA + 0.06);
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', onPointer);
    canvas.addEventListener('pointerup', onPointer);
    canvas.addEventListener('pointermove', onPointer);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (comboT > 0) { comboT -= dt; if (comboT <= 0) streak = 0; }
        if (charging && !ball.live) {
          power = Math.min(1, power + dt * 0.9);
          if (power >= 1) release();
        }

        if (ball.live) {
          ball.vy += 900 * dt;
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;

          // floor bounce
          if (ball.y > H - 30 - ball.r) {
            ball.y = H - 30 - ball.r;
            ball.vy *= -0.65;
            ball.vx *= 0.92;
            if (Math.abs(ball.vy) < 40 && Math.abs(ball.vx) < 40) {
              ball.live = false;
              if (!ball.scored) {
                streak = 0;
                floats.push({ x: ball.x, y: ball.y - 20, text: 'MISS', life: 0.8, col: '#f43f5e' });
                audio.beep(180, 0.1, 'sine', 0.04);
              }
              if (shots >= MAX_SHOTS) finish();
              else setTimeout(() => { if (!ended && !paused) resetBall(); }, 400);
            }
          }
          // walls
          if (ball.x < ball.r) { ball.x = ball.r; ball.vx = Math.abs(ball.vx) * 0.8; }
          if (ball.x > W - ball.r) { ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx) * 0.8; }

          // backboard
          if (ball.x + ball.r > BACK.x && ball.y > BACK.y && ball.y < BACK.y + BACK.h && ball.vx > 0) {
            ball.x = BACK.x - ball.r;
            ball.vx = -Math.abs(ball.vx) * 0.75;
            audio.beep(240, 0.05, 'square', 0.04);
            shake = 4;
          }

          // rim scoring: pass down through rim zone
          if (!ball.scored && ball.vy > 0
            && ball.x > RIM.x && ball.x < RIM.x + RIM.w
            && ball.y > RIM.y - 4 && ball.y < RIM.y + 16) {
            ball.scored = true;
            made++;
            streak++;
            comboT = 2.5;
            const pts = 2 + Math.min(8, streak);
            score += pts;
            floats.push({ x: RIM.x + RIM.w / 2, y: RIM.y - 24, text: `+${pts}${streak > 1 ? ` x${streak}` : ''}`, life: 0.9, col: '#fde047' });
            burst(RIM.x + RIM.w / 2, RIM.y, '#fde047', 18);
            audio.chord([660, 880, 1100], 0.1, 'triangle', 0.05);
            shake = 6;
            hooks.onScore(score);
            if (score > best) best = score;
          }
          // rim collision (posts)
          const postL = { x: RIM.x, y: RIM.y };
          const postR = { x: RIM.x + RIM.w, y: RIM.y };
          for (const post of [postL, postR]) {
            const dx = ball.x - post.x, dy = ball.y - post.y;
            const d = Math.hypot(dx, dy);
            if (d < ball.r + 5 && d > 0) {
              const nx = dx / d, ny = dy / d;
              const dot = ball.vx * nx + ball.vy * ny;
              ball.vx = (ball.vx - 2 * dot * nx) * 0.8;
              ball.vy = (ball.vy - 2 * dot * ny) * 0.8;
              ball.x = post.x + nx * (ball.r + 5);
              ball.y = post.y + ny * (ball.r + 5);
              audio.beep(300, 0.04, 'square', 0.035);
            }
          }
        }

        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 220 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 40 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#1a0f08');
        bg.addColorStop(0.5, '#0f1428');
        bg.addColorStop(1, '#050816');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // court floor
        const fl = ctx.createLinearGradient(0, H - 30, 0, H);
        fl.addColorStop(0, '#78350f');
        fl.addColorStop(1, '#451a03');
        ctx.fillStyle = fl;
        ctx.fillRect(0, H - 30, W, 30);
        ctx.fillStyle = 'rgba(253,224,71,.5)';
        ctx.fillRect(0, H - 30, W, 3);

        // backboard + rim
        ctx.fillStyle = '#e2e8f0';
        ctx.shadowColor = '#94a3b8';
        ctx.shadowBlur = 10;
        ctx.fillRect(BACK.x, BACK.y, 10, BACK.h);
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 3;
        ctx.strokeRect(BACK.x - 30, BACK.y + 20, 40, 50);
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 6;
        ctx.shadowColor = '#f43f5e';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(RIM.x, RIM.y);
        ctx.lineTo(RIM.x + RIM.w, RIM.y);
        ctx.stroke();
        ctx.shadowBlur = 0;
        // net
        ctx.strokeStyle = 'rgba(226,232,240,.6)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i <= 6; i++) {
          ctx.beginPath();
          ctx.moveTo(RIM.x + (RIM.w / 6) * i, RIM.y);
          ctx.lineTo(RIM.x + RIM.w / 2 + ((RIM.w / 6) * i - RIM.w / 2) * 0.4, RIM.y + 36);
          ctx.stroke();
        }
        for (let j = 1; j <= 3; j++) {
          const y = RIM.y + j * 10;
          const inset = j * 4;
          ctx.beginPath();
          ctx.moveTo(RIM.x + inset, y);
          ctx.lineTo(RIM.x + RIM.w - inset, y);
          ctx.stroke();
        }

        // aim guide + power
        if (!ball.live && started && !ended) {
          ctx.strokeStyle = 'rgba(253,224,71,.55)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 8]);
          ctx.beginPath();
          ctx.moveTo(ball.x, ball.y);
          ctx.lineTo(ball.x + Math.cos(aimA) * 160, ball.y + Math.sin(aimA) * 160);
          ctx.stroke();
          ctx.setLineDash([]);
          if (charging) {
            ctx.fillStyle = 'rgba(15,23,42,.85)';
            ctx.fillRect(ball.x - 30, ball.y + 28, 60, 10);
            ctx.fillStyle = power > 0.8 ? '#f43f5e' : power > 0.5 ? '#fde047' : '#22d3ee';
            ctx.fillRect(ball.x - 28, ball.y + 30, 56 * power, 6);
          }
        }

        // ball
        const br = ball.r;
        const g = ctx.createRadialGradient(ball.x - 4, ball.y - 4, 2, ball.x, ball.y, br);
        g.addColorStop(0, '#fb923c');
        g.addColorStop(1, '#c2410c');
        ctx.fillStyle = g;
        ctx.shadowColor = '#f97316';
        ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.arc(ball.x, ball.y, br, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(ball.x, ball.y, br, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ball.x - br, ball.y); ctx.lineTo(ball.x + br, ball.y); ctx.stroke();
        ctx.beginPath(); ctx.arc(ball.x, ball.y, br * 0.5, 0, Math.PI * 2); ctx.stroke();

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.45);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.9);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 20px system-ui, sans-serif';
          ctx.textAlign = 'center';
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
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText(`SHOT ${Math.min(shots + (ball.live ? 0 : 1), MAX_SHOTS)}/${MAX_SHOTS} · MADE ${made}`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = streak > 1 ? '#fde047' : '#94a3b8';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText(streak > 1 ? `🔥 x${streak}` : `BEST ${best}`, W - 18, 32);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#0f1428';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Made: ${made}/${MAX_SHOTS}`, 20, 30);
        ctx.fillStyle = '#f97316';
        ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('RALLY POINTS', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Hold to charge · aim with pointer / ↑ ↓ · release to shoot · 10 shots', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Final — ${made}/${MAX_SHOTS} · Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Tap or press Space / Restart for another round' : 'Press P or Pause to resume', W / 2, H / 2 + 26);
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
        if (action === 'jump') {
          if (down) { if (!ball.live) { charging = true; power = Math.max(power, 0.15); } }
          else release();
        }
      }
    };
  }
};
export default engine;
