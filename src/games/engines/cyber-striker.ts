import { setupCanvas, rafLoop, W, H, type EngineModule, type EngineHandle } from '../engine-types';
import { audio, bestScore, rr, glowText, plainText, Particles, overlayPanel, CREDIT } from '../fx';

/* Cyber Striker — Original 1v1 Neon Arcade Soccer by GameVerse Studio (Ahmed Becetti).
   90-second high-voltage stadium match against reactive AI: elastic ball & post physics,
   power-kick shockwaves, dash bursts, live crowd fireworks, and goal differential scoring! */

const PITCH = { x: 54, y: 54, w: W - 108, h: H - 82 };
const GOAL_H = 118;
const GOAL_TOP = PITCH.y + (PITCH.h - GOAL_H) / 2;
const GOAL_BOT = GOAL_TOP + GOAL_H;

type Actor = { x: number; y: number; vx: number; vy: number; r: number };

const engine: EngineModule = {
  start(canvas, hooks): EngineHandle {
    const ctx = setupCanvas(canvas);
    const P = new Particles();

    let p1: Actor = { x: 200, y: H / 2, vx: 0, vy: 0, r: 18 };
    let ai: Actor = { x: 600, y: H / 2, vx: 0, vy: 0, r: 18 };
    let ball: Actor = { x: W / 2, y: H / 2, vx: 0, vy: 0, r: 12 };
    let goalsP = 0, goalsA = 0;
    let score = 0;
    let best = bestScore.get('cyber-striker');
    let clock = 75;
    let goalFreeze = 0;
    let banner = '';
    let paused = false;
    let ended = false;
    let keys = { up: false, down: false, left: false, right: false, kick: false };
    let ptrTarget: { x: number; y: number } | null = null;

    const placeKickoff = () => {
      p1 = { x: PITCH.x + 125, y: PITCH.y + PITCH.h / 2, vx: 0, vy: 0, r: 18 };
      ai = { x: PITCH.x + PITCH.w - 125, y: PITCH.y + PITCH.h / 2, vx: 0, vy: 0, r: 18 };
      ball = { x: W / 2, y: PITCH.y + PITCH.h / 2, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 80, r: 12 };
    };

    const reset = () => {
      goalsP = 0; goalsA = 0; score = 0; clock = 75;
      goalFreeze = 0; banner = ''; paused = false; ended = false;
      placeKickoff();
      hooks.onScore(0);
    };

    const powerKick = () => {
      const dx = ball.x - p1.x, dy = ball.y - p1.y;
      const d = Math.hypot(dx, dy);
      if (d < p1.r + ball.r + 22) {
        const nx = dx / (d || 1), ny = dy / (d || 1);
        ball.vx = nx * 540;
        ball.vy = ny * 540;
        P.burst(ball.x, ball.y, 16, ['#38bdf8', '#fde047', '#ffffff'], 200, 0, 3.2);
        audio.beep(520, 0.09, 'square', 0.045, 220);
      } else {
        // Dash impulse
        const len = Math.hypot(p1.vx, p1.vy) || 1;
        p1.vx += (p1.vx / len) * 210;
        p1.vy += (p1.vy / len) * 210;
        audio.beep(360, 0.05, 'triangle', 0.03, 520);
      }
    };

    const collideActorBall = (a: Actor, col: string) => {
      const dx = ball.x - a.x, dy = ball.y - a.y;
      const d = Math.hypot(dx, dy);
      const minD = a.r + ball.r;
      if (d < minD && d > 0.001) {
        const nx = dx / d, ny = dy / d;
        ball.x = a.x + nx * minD;
        ball.y = a.y + ny * minD;
        const rel = (ball.vx - a.vx) * nx + (ball.vy - a.vy) * ny;
        if (rel < 0) {
          ball.vx -= 1.65 * rel * nx;
          ball.vy -= 1.65 * rel * ny;
        }
        ball.vx += nx * 135;
        ball.vy += ny * 135;
        P.burst(ball.x - nx * ball.r, ball.y - ny * ball.r, 6, [col, '#ffffff'], 110, 0, 2.5);
        audio.beep(300, 0.04, 'triangle', 0.03);
      }
    };

    const onKey = (e: KeyboardEvent) => {
      audio.unlock();
      const d = e.type === 'keydown';
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keys.left = d; e.preventDefault(); }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keys.right = d; e.preventDefault(); }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { keys.up = d; e.preventDefault(); }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { keys.down = d; e.preventDefault(); }
      if (d && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (ended) reset(); else powerKick(); }
      if (d && (e.key === 'p' || e.key === 'P')) paused = !paused;
    };

    const onPointerDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      const r = canvas.getBoundingClientRect();
      ptrTarget = { x: ((e.clientX - r.left) * W) / (r.width || W), y: ((e.clientY - r.top) * H) / (r.height || H) };
      powerKick();
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!ptrTarget) return;
      const r = canvas.getBoundingClientRect();
      ptrTarget = { x: ((e.clientX - r.left) * W) / (r.width || W), y: ((e.clientY - r.top) * H) / (r.height || H) };
    };
    const onPointerUp = () => { ptrTarget = null; };

    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);

    reset();

    const loop = rafLoop((dt) => {
      if (!paused && !ended) {
        P.update(dt);
        if (goalFreeze > 0) {
          goalFreeze -= dt;
          if (goalFreeze <= 0) { banner = ''; placeKickoff(); }
        } else {
          clock -= dt;
          if (clock <= 0) {
            clock = 0;
            ended = true;
            if (goalsP > goalsA) {
              score += 500 + (goalsP - goalsA) * 200;
              audio.chord([523, 659, 784, 1046], 0.28, 'triangle', 0.05);
            } else {
              audio.chord([260, 196, 146], 0.25, 'sawtooth', 0.045);
            }
            if (score > best) { best = score; bestScore.submit('cyber-striker', score); }
            hooks.onScore(score);
            hooks.onEnd(score);
          }

          // Player movement
          let mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
          let my = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
          if (ptrTarget) {
            const dx = ptrTarget.x - p1.x, dy = ptrTarget.y - p1.y;
            const l = Math.hypot(dx, dy);
            if (l > 8) { mx = dx / l; my = dy / l; }
          }
          const ml = Math.hypot(mx, my) || 1;
          p1.vx += (mx / ml) * (mx || my ? 980 : 0) * dt;
          p1.vy += (my / ml) * (mx || my ? 980 : 0) * dt;
          p1.vx *= Math.pow(0.04, dt);
          p1.vy *= Math.pow(0.04, dt);
          p1.x = Math.max(PITCH.x + p1.r, Math.min(PITCH.x + PITCH.w - p1.r, p1.x + p1.vx * dt));
          p1.y = Math.max(PITCH.y + p1.r, Math.min(PITCH.y + PITCH.h - p1.r, p1.y + p1.vy * dt));

          // Smart AI positioning (gets behind ball to strike toward left goal)
          const targetX = ball.x > ai.x - 10 ? Math.min(PITCH.x + PITCH.w - 30, ball.x + 36) : ball.x + 12;
          const targetY = ball.x > ai.x && Math.abs(ball.y - ai.y) < 34 ? ai.y + (ball.y > PITCH.y + PITCH.h / 2 ? -55 : 55) : ball.y;
          const adx = targetX - ai.x, ady = targetY - ai.y;
          const al = Math.hypot(adx, ady) || 1;
          ai.vx += (adx / al) * 820 * dt;
          ai.vy += (ady / al) * 820 * dt;
          ai.vx *= Math.pow(0.05, dt);
          ai.vy *= Math.pow(0.05, dt);
          ai.x = Math.max(PITCH.x + ai.r, Math.min(PITCH.x + PITCH.w - ai.r, ai.x + ai.vx * dt));
          ai.y = Math.max(PITCH.y + ai.r, Math.min(PITCH.y + PITCH.h - ai.r, ai.y + ai.vy * dt));

          // Actor vs Actor separation
          const pdx = ai.x - p1.x, pdy = ai.y - p1.y, pd = Math.hypot(pdx, pdy);
          if (pd < p1.r + ai.r && pd > 0.01) {
            const ov = (p1.r + ai.r - pd) / 2;
            p1.x -= (pdx / pd) * ov; p1.y -= (pdy / pd) * ov;
            ai.x += (pdx / pd) * ov; ai.y += (pdy / pd) * ov;
          }

          // Ball physics
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
          ball.vx *= Math.pow(0.45, dt);
          ball.vy *= Math.pow(0.45, dt);
          const bSpd = Math.hypot(ball.vx, ball.vy);
          if (bSpd > 620) { ball.vx = (ball.vx / bSpd) * 620; ball.vy = (ball.vy / bSpd) * 620; }

          collideActorBall(p1, '#38bdf8');
          collideActorBall(ai, '#f43f5e');

          // Pitch walls & Goals
          if (ball.y - ball.r < PITCH.y) { ball.y = PITCH.y + ball.r; ball.vy = Math.abs(ball.vy) * 0.88; audio.beep(220, 0.03, 'sine', 0.025); }
          if (ball.y + ball.r > PITCH.y + PITCH.h) { ball.y = PITCH.y + PITCH.h - ball.r; ball.vy = -Math.abs(ball.vy) * 0.88; audio.beep(220, 0.03, 'sine', 0.025); }

          const inGoalMouth = ball.y > GOAL_TOP && ball.y < GOAL_BOT;
          if (!inGoalMouth) {
            if (ball.x - ball.r < PITCH.x) { ball.x = PITCH.x + ball.r; ball.vx = Math.abs(ball.vx) * 0.88; audio.beep(220, 0.03, 'sine', 0.025); }
            if (ball.x + ball.r > PITCH.x + PITCH.w) { ball.x = PITCH.x + PITCH.w - ball.r; ball.vx = -Math.abs(ball.vx) * 0.88; audio.beep(220, 0.03, 'sine', 0.025); }
          } else {
            if (ball.x > PITCH.x + PITCH.w + 8) {
              // Player scored!
              goalsP++;
              score += 300;
              if (score > best) { best = score; bestScore.submit('cyber-striker', score); }
              hooks.onScore(score);
              goalFreeze = 1.4;
              banner = 'GOOOAL! +300';
              P.burst(PITCH.x + PITCH.w, ball.y, 45, ['#38bdf8', '#fde047', '#10b981'], 260, 120, 4);
              audio.chord([523, 659, 784, 1046], 0.22, 'triangle', 0.05);
            } else if (ball.x < PITCH.x - 8) {
              // AI scored
              goalsA++;
              goalFreeze = 1.4;
              banner = 'AI SCORES!';
              P.burst(PITCH.x, ball.y, 35, ['#f43f5e', '#fb923c'], 240, 120, 4);
              audio.chord([260, 196, 155], 0.22, 'sawtooth', 0.045);
            }
          }
        }
      }

      // Render Cyber Stadium
      ctx.fillStyle = '#060a18';
      ctx.fillRect(0, 0, W, H);

      // Turf stripes
      for (let i = 0; i < 10; i++) {
        const sw = PITCH.w / 10;
        ctx.fillStyle = i % 2 === 0 ? '#064e3b' : '#065f46';
        ctx.fillRect(PITCH.x + i * sw, PITCH.y, sw, PITCH.h);
      }

      // Neon pitch markings
      ctx.save();
      ctx.strokeStyle = 'rgba(167, 243, 208, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
      ctx.beginPath(); ctx.moveTo(W / 2, PITCH.y); ctx.lineTo(W / 2, PITCH.y + PITCH.h); ctx.stroke();
      ctx.beginPath(); ctx.arc(W / 2, PITCH.y + PITCH.h / 2, 52, 0, Math.PI * 2); ctx.stroke();

      // Goal cages
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.strokeRect(PITCH.x - 24, GOAL_TOP, 24, GOAL_H);
      ctx.strokeStyle = '#f43f5e';
      ctx.strokeRect(PITCH.x + PITCH.w, GOAL_TOP, 24, GOAL_H);
      ctx.restore();

      // Scoreboard Header
      overlayPanel(ctx, W / 2 - 250, 8, 500, 38);
      plainText(ctx, `YOU  ${goalsP}`, W / 2 - 120, 27, 18, '#38bdf8', 'center', 800);
      plainText(ctx, `${Math.ceil(clock)}s`, W / 2, 27, 17, '#fde047', 'center', 800);
      plainText(ctx, `${goalsA}  AI`, W / 2 + 120, 27, 18, '#f43f5e', 'center', 800);
      plainText(ctx, `PTS ${score}`, 60, 27, 13, '#cbd5e1', 'left', 700);
      plainText(ctx, `BEST ${best}`, W - 60, 27, 13, '#fde047', 'right', 700);

      // Draw Strikers
      const drawStriker = (a: Actor, main: string, ring: string, lbl: string) => {
        ctx.save();
        ctx.shadowColor = main;
        ctx.shadowBlur = 14;
        ctx.fillStyle = main;
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = ring; ctx.lineWidth = 3; ctx.stroke();
        ctx.shadowBlur = 0;
        plainText(ctx, lbl, a.x, a.y, 10, '#fff', 'center', 800);
        ctx.restore();
      };
      drawStriker(p1, '#0284c7', '#bae6fd', 'YOU');
      drawStriker(ai, '#e11d48', '#fecdd3', 'CPU');

      // Ball
      ctx.save();
      ctx.shadowColor = '#fde047';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();

      P.draw(ctx);
      if (banner) glowText(ctx, banner, W / 2, H / 2, 36, banner.startsWith('G') ? '#fde047' : '#f43f5e', 20);
      plainText(ctx, CREDIT, W - 14, H - 10, 10, 'rgba(148,163,184,0.55)', 'right', 500);

      if (paused || ended) {
        overlayPanel(ctx, W / 2 - 190, H / 2 - 76, 380, 152);
        const title = !ended ? 'PAUSED' : goalsP > goalsA ? 'VICTORY!' : goalsP === goalsA ? 'FULL TIME DRAW' : 'DEFEAT';
        glowText(ctx, title, W / 2, H / 2 - 22, 28, goalsP > goalsA ? '#10b981' : '#38bdf8');
        plainText(ctx, ended ? `Final ${goalsP} - ${goalsA} · Score ${score}` : 'Press P or Pause to resume', W / 2, H / 2 + 12, 15, '#fde047');
        if (ended) plainText(ctx, 'Click / Tap / Space for Rematch', W / 2, H / 2 + 42, 13, '#cbd5e1');
      }
    });

    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('keyup', onKey);
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (action === 'left') keys.left = down;
        if (action === 'right') keys.right = down;
        if (action === 'jump' && down) powerKick();
      }
    };
  }
};

export default engine;
