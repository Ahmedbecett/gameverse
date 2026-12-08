import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Pinball Punk — original GameVerse Studio one-flipper pinball.
   Bumpers score, targets open the multiball gate, never drain.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Bumper = { x: number; y: number; r: number; cool: number; val: number };
type Target = { x: number; y: number; lit: boolean };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let balls: { x: number; y: number; vx: number; vy: number }[] = [];
    let bumpers: Bumper[] = [];
    let targets: Target[] = [];
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let score = 0, best = bestScore.get('pinball-punk');
    let lives = 3, plunger = 0, charging = false;
    let flipL = 0, flipR = 0; // rotation offsets -1..1
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, multiball = false;
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];
    const keys = new Set<string>();

    const TABLE = { x: 40, y: 30, w: W - 80, h: H - 60 };
    const DRAIN_Y = TABLE.y + TABLE.h - 10;

    const resetBall = () => {
      balls = [{ x: TABLE.x + TABLE.w - 36, y: TABLE.y + TABLE.h - 70, vx: 0, vy: 0 }];
    };

    const reset = () => {
      bumpers = [
        { x: W * 0.35, y: TABLE.y + 110, r: 24, cool: 0, val: 100 },
        { x: W * 0.55, y: TABLE.y + 90, r: 24, cool: 0, val: 100 },
        { x: W * 0.45, y: TABLE.y + 170, r: 28, cool: 0, val: 150 },
        { x: W * 0.3, y: TABLE.y + 230, r: 20, cool: 0, val: 75 },
        { x: W * 0.62, y: TABLE.y + 220, r: 20, cool: 0, val: 75 }
      ];
      targets = [
        { x: TABLE.x + 60, y: TABLE.y + 80, lit: false },
        { x: TABLE.x + 90, y: TABLE.y + 110, lit: false },
        { x: TABLE.x + 120, y: TABLE.y + 80, lit: false }
      ];
      score = 0; lives = 3; plunger = 0; charging = false;
      flipL = 0; flipR = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; multiball = false;
      particles = []; floats = []; keys.clear();
      resetBall();
      hooks.onScore(0);
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 35;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35, col });
      }
      if (particles.length > 150) particles.splice(0, particles.length - 150);
    };

    const launch = (power: number) => {
      const b = balls[0];
      if (!b) return;
      b.vx = -80 - power * 60;
      b.vy = -420 - power * 380;
      audio.beep(360, 0.08, 'triangle', 0.04, 620);
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      const k = e.key;
      if (down) {
        if (ended) { if (k === ' ' || k === 'Enter') reset(); return; }
        if (!started) { if (k === ' ' || k === 'Enter') { started = true; return; } }
        if (k === 'p' || k === 'P') { paused = !paused; return; }
        keys.add(k);
        if (k === 'ArrowLeft' || k === 'a') flipL = 1;
        if (k === 'ArrowRight' || k === 'd') flipR = 1;
        if (k === ' ') {
          if (!balls[0] || Math.abs(balls[0].vx) + Math.abs(balls[0].vy) < 40) {
            charging = true;
            plunger = Math.min(1, plunger + 0.04);
          }
          e.preventDefault?.();
        }
      } else {
        keys.delete(k);
        if (k === 'ArrowLeft' || k === 'a') flipL = 0;
        if (k === 'ArrowRight' || k === 'd') flipR = 0;
        if (k === ' ' && charging) {
          charging = false;
          launch(plunger);
          plunger = 0;
        }
      }
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const py = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      if (py > H * 0.55) {
        if (px < W * 0.5) flipL = 1;
        else flipR = 1;
      } else if (px > W * 0.75) {
        // launch zone
        if (!balls[0] || Math.abs(balls[0].vx) + Math.abs(balls[0].vy) < 40) {
          launch(0.85);
        }
      }
    };
    const onUp = () => { flipL = 0; flipR = 0; };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (charging) plunger = Math.min(1, plunger + dt * 1.2);

        for (const b of balls) {
          // physics
          b.vy += 280 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.vx *= 0.999;
          b.vy *= 0.999;

          // walls
          if (b.x < TABLE.x + 8) { b.x = TABLE.x + 8; b.vx = Math.abs(b.vx) * 0.85; }
          if (b.x > TABLE.x + TABLE.w - 8) { b.x = TABLE.x + TABLE.w - 8; b.vx = -Math.abs(b.vx) * 0.85; }
          if (b.y < TABLE.y + 8) { b.y = TABLE.y + 8; b.vy = Math.abs(b.vy) * 0.85; }

          // plunger lane right wall
          if (b.x > TABLE.x + TABLE.w - 50 && b.y > TABLE.y + TABLE.h - 140) {
            // lane separator
            if (b.vx > 0 && b.x > TABLE.x + TABLE.w - 56 && b.x < TABLE.x + TABLE.w - 48 && b.y < TABLE.y + TABLE.h - 100) {
              b.x = TABLE.x + TABLE.w - 56;
              b.vx = -Math.abs(b.vx);
            }
          }

          // bumpers
          for (const bp of bumpers) {
            const d = Math.hypot(b.x - bp.x, b.y - bp.y);
            if (d < bp.r + 8) {
              const nx = (b.x - bp.x) / (d || 1);
              const ny = (b.y - bp.y) / (d || 1);
              const speed = Math.max(280, Math.hypot(b.vx, b.vy) * 1.05);
              b.vx = nx * speed;
              b.vy = ny * speed;
              b.x = bp.x + nx * (bp.r + 9);
              b.y = bp.y + ny * (bp.r + 9);
              if (bp.cool <= 0) {
                bp.cool = 0.15;
                score += bp.val;
                burst(bp.x, bp.y, '#fde047', 12);
                audio.beep(600 + bp.val, 0.06, 'triangle', 0.045);
                floats.push({ x: bp.x, y: bp.y - 20, text: `+${bp.val}`, life: 0.5, col: '#fde047' });
                hooks.onScore(score);
              }
            }
          }
          for (const bp of bumpers) bp.cool = Math.max(0, bp.cool - dt);

          // targets
          for (const t of targets) {
            if (t.lit) continue;
            if (Math.abs(b.x - t.x) < 14 && Math.abs(b.y - t.y) < 14) {
              t.lit = true;
              score += 250;
              burst(t.x, t.y, '#22d3ee', 14);
              audio.beep(880, 0.07, 'triangle', 0.05);
              floats.push({ x: t.x, y: t.y - 16, text: '+250', life: 0.6, col: '#22d3ee' });
              hooks.onScore(score);
              if (targets.every((tt) => tt.lit) && !multiball) {
                multiball = true;
                score += 1000;
                audio.chord([523, 659, 784, 1047], 0.16, 'triangle', 0.05);
                floats.push({ x: W / 2, y: TABLE.y + 40, text: 'MULTIBALL!', life: 1.2, col: '#fde047' });
                balls.push({ x: balls[0]?.x ?? W / 2, y: TABLE.y + 60, vx: -150, vy: -200 });
                balls.push({ x: balls[0]?.x ?? W / 2, y: TABLE.y + 60, vx: 150, vy: -200 });
                hooks.onScore(score);
              }
            }
          }

          // flippers
          const fy = TABLE.y + TABLE.h - 70;
          const flX = TABLE.x + TABLE.w * 0.32;
          const frX = TABLE.x + TABLE.w * 0.68;
          const flipHit = (fx: number, dir: number, active: number) => {
            const ang = active ? dir * 0.55 : dir * -0.4;
            const tipX = fx + Math.cos(ang) * 55 * (dir > 0 ? 1 : -1);
            const tipY = fy + Math.sin(Math.abs(ang)) * 20;
            // segment distance approx
            const midX = (fx + tipX) / 2;
            const midY = (fy + tipY) / 2;
            if (Math.hypot(b.x - midX, b.y - midY) < 28 && b.vy > 0) {
              b.vy = -Math.abs(b.vy) * 1.05 - (active ? 180 : 0);
              b.vx += (b.x - fx) * 3;
              audio.beep(480, 0.05, 'triangle', 0.04);
              return true;
            }
            return false;
          };
          if (b.y > fy - 30) {
            flipHit(flX, 1, flipL);
            flipHit(frX, -1, flipR);
          }

          // outlanes / drain
          if (b.y > DRAIN_Y) {
            b.y = DRAIN_Y + 999;
          }
        }

        // remove drained
        const before = balls.length;
        balls = balls.filter((b) => b.y < DRAIN_Y);
        if (balls.length < before) {
          burst(W / 2, DRAIN_Y, '#f43f5e', 16);
          audio.chord([330, 262, 196], 0.14, 'sawtooth', 0.045);
          if (multiball && balls.length > 0) {
            // multiball continues with remaining
          } else {
            lives--;
            multiball = false;
            targets.forEach((t) => { t.lit = false; });
            if (lives <= 0) {
              ended = true;
              if (score > best) { best = score; bestScore.submit('pinball-punk', score); }
              hooks.onScore(score);
              hooks.onEnd(score);
            } else {
              resetBall();
              hooks.onScore(score);
            }
          }
        }

        // score tick
        score += Math.floor(dt * 5);
        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 30 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        // table
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#2e1065');
        bg.addColorStop(1, '#701a75');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.roundRect?.(TABLE.x, TABLE.y, TABLE.w, TABLE.h, 18);
        ctx.fill();
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 4;
        ctx.stroke();

        // art lines
        ctx.strokeStyle = 'rgba(168,85,247,.3)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(W * 0.45, TABLE.y + 170, 80, 0, Math.PI * 2);
        ctx.stroke();

        for (const bp of bumpers) {
          const glow = bp.cool > 0;
          ctx.fillStyle = glow ? '#fde047' : '#22d3ee';
          ctx.shadowColor = glow ? '#facc15' : '#67e8f9';
          ctx.shadowBlur = glow ? 22 : 12;
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, bp.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 11px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(bp.val), bp.x, bp.y + 1);
        }

        for (const t of targets) {
          ctx.fillStyle = t.lit ? '#22c55e' : '#475569';
          ctx.shadowColor = t.lit ? '#22c55e' : 'transparent';
          ctx.shadowBlur = t.lit ? 14 : 0;
          ctx.beginPath();
          ctx.roundRect?.(t.x - 14, t.y - 10, 28, 20, 4);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 10px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(t.lit ? 'ON' : 'OFF', t.x, t.y + 1);
        }

        // flippers
        const fy = TABLE.y + TABLE.h - 70;
        const drawFlip = (fx: number, dir: number, active: number) => {
          const ang = active ? dir * 0.55 : dir * -0.4;
          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(ang * (dir > 0 ? 1 : -1) * (dir > 0 ? 1 : -1));
          ctx.rotate(dir > 0 ? ang : -ang);
          ctx.fillStyle = '#f43f5e';
          ctx.shadowColor = '#fb7185';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.roundRect?.(dir > 0 ? 0 : -55, -8, 55, 16, 8);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.restore();
        };
        drawFlip(TABLE.x + TABLE.w * 0.32, 1, flipL);
        drawFlip(TABLE.x + TABLE.w * 0.68, -1, flipR);

        // plunger
        ctx.fillStyle = '#334155';
        ctx.fillRect(TABLE.x + TABLE.w - 40, TABLE.y + TABLE.h - 130, 24, 120);
        ctx.fillStyle = '#fde047';
        const ph = 20 + plunger * 80;
        ctx.fillRect(TABLE.x + TABLE.w - 36, TABLE.y + TABLE.h - 20 - ph, 16, ph);

        for (const b of balls) {
          ctx.fillStyle = '#e2e8f0';
          ctx.shadowColor = '#fff';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#94a3b8';
          ctx.beginPath();
          ctx.arc(b.x - 2, b.y - 2, 3, 0, Math.PI * 2);
          ctx.fill();
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.35);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.7);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 16px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(f.text, f.x, f.y);
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, TABLE.x + 8, TABLE.y + 24);
        ctx.textAlign = 'right';
        ctx.fillStyle = lives <= 1 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText('●'.repeat(Math.max(0, lives)), TABLE.x + TABLE.w - 48, TABLE.y + 24);
        if (multiball) {
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 13px system-ui, sans-serif';
          ctx.fillText('MULTIBALL', W / 2, TABLE.y + 24);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 8);
        ctx.restore();
      } else {
        ctx.fillStyle = '#701a75';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Lives: ${lives}`, 20, 30);
        for (const b of balls) {
          ctx.beginPath(); ctx.arc(b.x, b.y, 9, 0, Math.PI * 2); ctx.fill();
        }
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.75)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('PINBALL PUNK', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Hold space to charge plunger · A/D or tap sides for flippers · light all targets', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.78)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Tilted — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `Best ${best} · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', key);
        window.removeEventListener('keyup', key);
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointerup', onUp);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (down) {
          if (!started) { if (action === 'jump') { started = true; return; } }
          if (ended) { if (action === 'jump') reset(); return; }
          if (action === 'left') flipL = 1;
          else if (action === 'right') flipR = 1;
          else if (action === 'jump') launch(0.85);
        } else {
          if (action === 'left') flipL = 0;
          else if (action === 'right') flipR = 0;
        }
      }
    };
  }
};
export default engine;
