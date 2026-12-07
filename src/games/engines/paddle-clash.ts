import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Paddle Clash — original GameVerse Studio neon paddle sports game.
   Three modes: Classic (first to 5), Sudden Death (one life, endless rallies)
   and Target Break (smash glowing blocks). Mouse/keys control, AI that reads
   the ball with reaction error. Defensive canvas/fx checks keep headless tests green. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Mode = 'classic' | 'survival' | 'targets';
type Block = { x: number; y: number; hp: number; max: number };

const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: 'classic', label: 'CLASSIC · first to 5', hint: 'Outscore the AI to 5 points' },
  { id: 'survival', label: 'SURVIVAL · endless', hint: 'One life — how long can you rally?' },
  { id: 'targets', label: 'TARGETS · break blocks', hint: 'Smash every block before time runs out' }
];

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let modeIdx = 0;
    let mode: Mode = 'classic';
    let playerY = H / 2, aiY = H / 2;
    let ballX = W / 2, ballY = H / 2, ballVX = 0, ballVY = 0;
    let score = 0, best = bestScore.get('paddle-clash');
    let pScore = 0, aScore = 0, rally = 0, bestRally = 0, timeLeft = 0;
    let paused = false, ended = false, selecting = true, launched = false;
    let serveDir = 1, shake = 0, elapsed = 0, aiErr = 0;
    let blocks: Block[] = [];
    let sparks: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    const keys = new Set<string>();
    let pointerY: number | null = null;

    const P_H = 86, P_W = 12;
    const P_X = 40, AI_X = W - 52;
    const R = 9;

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 60 + (i % 4) * 40;
        sparks.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (sparks.length > 150) sparks.splice(0, sparks.length - 150);
    };

    const buildTargets = () => {
      blocks = [];
      for (let r = 0; r < 4; r++)
        for (let c = 0; c < 8; c++)
          blocks.push({ x: 150 + c * 64, y: 70 + r * 34, hp: r < 2 ? 2 : 1, max: r < 2 ? 2 : 1 });
      timeLeft = 75;
    };

    const serve = (dir: number) => {
      ballX = W / 2; ballY = H / 2;
      const ang = (Math.random() * 0.7 - 0.35);
      const speed = 330 + Math.min(160, rally * 6);
      ballVX = Math.cos(ang) * speed * dir;
      ballVY = Math.sin(ang) * speed;
      launched = true;
      serveDir = dir;
    };

    const selectMode = (m: Mode) => {
      mode = m;
      selecting = false;
      ended = false;
      paused = false;
      pScore = 0; aScore = 0; rally = 0; bestRally = 0; score = 0;
      playerY = H / 2; aiY = H / 2;
      aiErr = 0;
      if (m === 'targets') buildTargets();
      else timeLeft = 0;
      hooks.onScore(0);
      serve(Math.random() < 0.5 ? 1 : -1);
      audio.unlock();
      audio.chord([440, 554, 659], 0.12, 'triangle', 0.045);
    };

    const finish = (win: boolean, reason: string) => {
      ended = true;
      launched = false;
      if (score > best) { best = score; bestScore.submit('paddle-clash', score); }
      audio.chord(win ? [523, 659, 784] : [330, 262, 196], 0.2, win ? 'triangle' : 'sawtooth', 0.05);
      burst(W / 2, H / 2, win ? '#22d3ee' : '#f43f5e', 26);
      (finish as unknown as { reason?: string }).reason = reason;
      hooks.onEnd(score);
    };

    const award = (p: number) => {
      score += p;
      hooks.onScore(score);
      if (score > best) best = Math.max(best, score);
    };

    const reset = () => {
      selecting = true;
      ended = false; paused = false; launched = false;
      pScore = 0; aScore = 0; score = 0; rally = 0; bestRally = 0;
      playerY = H / 2; aiY = H / 2; ballX = W / 2; ballY = H / 2;
      ballVX = 0; ballVY = 0; shake = 0; elapsed = 0; timeLeft = 0;
      blocks = []; sparks = []; pointerY = null;
      keys.clear();
      hooks.onScore(0);
    };

    const onPointer = (e: PointerEvent) => {
      if (e.type === 'pointermove' || e.type === 'pointerdown') {
        const rect = canvas.getBoundingClientRect();
        pointerY = ((e.clientY - rect.top) * H) / (rect.height || H);
      }
      if (e.type === 'pointerdown') {
        audio.unlock();
        if (selecting) {
          // mode buttons centered
          const rect = canvas.getBoundingClientRect();
          const px = ((e.clientX - rect.left) * W) / (rect.width || W);
          const py = ((e.clientY - rect.top) * H) / (rect.height || H);
          if (py > H / 2 - 10 && py < H / 2 + 130) {
            const i = Math.floor((px - 70) / 230);
            if (i >= 0 && i < 3) selectMode(MODES[i].id);
          }
          return;
        }
        if (ended) { reset(); return; }
      }
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      const k = e.key;
      if (down) {
        if (selecting) {
          if (k === 'ArrowLeft' || k === 'a') modeIdx = (modeIdx + 2) % 3;
          if (k === 'ArrowRight' || k === 'd') modeIdx = (modeIdx + 1) % 3;
          if (k === ' ' || k === 'Enter') selectMode(MODES[modeIdx].id);
          return;
        }
        if (ended && (k === ' ' || k === 'Enter')) { reset(); return; }
        if (k === 'p' || k === 'P') { paused = !paused; return; }
        keys.add(k);
      } else keys.delete(k);
    };

    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', onPointer);
    canvas.addEventListener('pointermove', onPointer);

    const loop = rafLoop((dt) => {
      if (!paused && !selecting && !ended) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (timeLeft > 0) {
          timeLeft -= dt;
          if (timeLeft <= 0) { timeLeft = 0; finish(true, 'time'); }
        }
        for (const sp of sparks) { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 180 * dt; sp.life -= dt; }
        sparks = sparks.filter((sp) => sp.life > 0);

        // player
        const manual = pointerY ?? (keys.has('ArrowUp') || keys.has('w') ? -1 : keys.has('ArrowDown') || keys.has('s') ? 1 : 0);
        if (typeof manual === 'number' && manual !== 0) {
          const target = manual === -1 ? playerY - 1 : manual === 1 ? playerY + 1 : manual;
          if (manual === -1 || manual === 1) playerY += manual * 480 * dt;
          else playerY += (target - playerY) * Math.min(1, dt * 14);
        } else if (pointerY !== null) {
          playerY += (pointerY - playerY) * Math.min(1, dt * 16);
        }
        playerY = Math.max(P_H / 2 + 48, Math.min(H - P_H / 2 - 12, playerY));

        // AI with reaction error
        if (launched) {
          const predict = mode === 'targets' ? H / 2 : ballY + ballVY * 0.18;
          aiErr += (Math.random() - 0.5) * 40 * dt * (1 + rally * 0.05);
          aiErr = Math.max(-26, Math.min(26, aiErr));
          const aiTarget = predict + aiErr;
          const aiSpeed = 300 + Math.min(140, rally * 5) + (mode === 'classic' ? 40 : 0);
          if (aiY < aiTarget - 6) aiY += aiSpeed * dt;
          else if (aiY > aiTarget + 6) aiY -= aiSpeed * dt;
        }
        aiY = Math.max(P_H / 2 + 48, Math.min(H - P_H / 2 - 12, aiY));

        if (!launched && !ended) {
          ballY = H / 2;
          ballX = W / 2;
        }

        if (launched) {
          ballX += ballVX * dt;
          ballY += ballVY * dt;

          // walls
          if (ballY < 48 + R) { ballY = 48 + R; ballVY = Math.abs(ballVY); audio.beep(300, 0.04, 'square', 0.03); }
          if (ballY > H - R) { ballY = H - R; ballVY = -Math.abs(ballVY); audio.beep(300, 0.04, 'square', 0.03); }

          // paddles
          const hitP = ballX - R < P_X + P_W && ballX > P_X - 8
            && ballY > playerY - P_H / 2 - R && ballY < playerY + P_H / 2 + R;
          const hitA = ballX + R > AI_X && ballX < AI_X + P_W + 8
            && ballY > aiY - P_H / 2 - R && ballY < aiY + P_H / 2 + R;

          if (hitP && ballVX < 0) {
            const rel = (ballY - playerY) / (P_H / 2);
            const speed = Math.min(620, Math.hypot(ballVX, ballVY) * 1.05 + 8);
            const ang = rel * 0.9;
            ballVX = Math.cos(ang) * speed;
            ballVY = Math.sin(ang) * speed;
            ballX = P_X + P_W + R + 1;
            rally++;
            bestRally = Math.max(bestRally, rally);
            if (mode === 'classic') award(0); // points on goal only
            else award(2);
            audio.beep(420 + rally * 12, 0.06, 'triangle', 0.045, 560);
            burst(ballX, ballY, '#22d3ee', 8);
          }
          if (hitA && ballVX > 0) {
            const rel = (ballY - aiY) / (P_H / 2);
            const speed = Math.min(620, Math.hypot(ballVX, ballVY) * 1.04 + 6);
            const ang = rel * 0.9;
            ballVX = -Math.cos(ang) * speed;
            ballVY = Math.sin(ang) * speed;
            ballX = AI_X - R - 1;
            rally++;
            bestRally = Math.max(bestRally, rally);
            if (mode !== 'classic') award(2);
            audio.beep(360 + Math.min(rally, 20) * 8, 0.06, 'square', 0.04, 300);
          }

          // targets blocks
          if (mode === 'targets') {
            for (const b of blocks) {
              if (b.hp <= 0) continue;
              if (ballX + R > b.x - 22 && ballX - R < b.x + 22 && ballY + R > b.y - 11 && ballY - R < b.y + 11) {
                b.hp--;
                ballVY = ballVY > 0 ? -Math.abs(ballVY) : Math.abs(ballVY);
                if (b.hp <= 0) {
                  award(50 + rally * 5);
                  audio.beep(700 + Math.random() * 200, 0.08, 'triangle', 0.05, 1100);
                  burst(b.x, b.y, b.max > 1 ? '#a855f7' : '#22d3ee', 14);
                } else {
                  award(15);
                  audio.beep(500, 0.05, 'square', 0.04);
                  burst(b.x, b.y, '#fde047', 6);
                }
                break;
              }
            }
            if (blocks.every((b) => b.hp <= 0)) {
              award(Math.floor(timeLeft) * 20);
              finish(true, 'cleared');
            }
            if (ballY > H - 4) {
              // ball lost in targets — reset to center, keep going
              serve(-1);
              shake = 6;
            }
          }

          // goals
          if (ballX < -20) {
            if (mode === 'classic') {
              aScore++;
              shake = 8;
              audio.beep(180, 0.16, 'sawtooth', 0.05, 90);
              if (aScore >= 5) finish(false, 'concede');
              else serve(1);
            } else if (mode === 'survival') {
              finish(false, 'miss');
            } else {
              serve(1);
            }
          }
          if (ballX > W + 20) {
            if (mode === 'classic') {
              pScore++;
              award(100);
              shake = 6;
              audio.beep(660, 0.1, 'triangle', 0.05, 990);
              burst(W - 40, ballY, '#22d3ee', 18);
              if (pScore >= 5) finish(true, 'win');
              else serve(-1);
            } else if (mode === 'survival') {
              award(60);
              serve(-1);
            } else {
              serve(-1);
            }
          }
        }
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 58) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#050816');
        bg.addColorStop(1, '#0f1735');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // center net
        ctx.strokeStyle = 'rgba(148,163,184,.18)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 12]);
        ctx.beginPath(); ctx.moveTo(W / 2, 52); ctx.lineTo(W / 2, H - 12); ctx.stroke();
        ctx.setLineDash([]);

        if (mode === 'targets' && !selecting) {
          for (const b of blocks) {
            if (b.hp <= 0) continue;
            const col = b.max > 1 ? (b.hp > 1 ? '#a855f7' : '#c084fc') : '#22d3ee';
            ctx.fillStyle = col;
            ctx.shadowColor = col;
            ctx.shadowBlur = 10;
            ctx.fillRect(b.x - 22, b.y - 11, 44, 22);
            ctx.shadowBlur = 0;
            if (b.max > 1) {
              ctx.fillStyle = 'rgba(255,255,255,.4)';
              ctx.fillRect(b.x - 22, b.y - 11, 44 * (b.hp / b.max), 4);
            }
          }
        }

        // paddles
        const pGrad = ctx.createLinearGradient(P_X, playerY - P_H / 2, P_X + P_W, playerY + P_H / 2);
        pGrad.addColorStop(0, '#22d3ee');
        pGrad.addColorStop(1, '#818cf8');
        ctx.fillStyle = pGrad;
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 16;
        ctx.fillRect(P_X, playerY - P_H / 2, P_W, P_H);
        ctx.fillStyle = '#f43f5e';
        ctx.shadowColor = '#f43f5e';
        ctx.fillRect(AI_X, aiY - P_H / 2, P_W, P_H);
        ctx.shadowBlur = 0;

        // ball
        if (!selecting) {
          ctx.fillStyle = '#fde047';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 18;
          ctx.beginPath(); ctx.arc(ballX, ballY, R, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
        }

        for (const sp of sparks) {
          ctx.globalAlpha = Math.max(0, sp.life / 0.4);
          ctx.fillStyle = sp.col;
          ctx.beginPath(); ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        // HUD
        if (!selecting) {
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '700 17px system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(`SCORE ${score}`, 20, 32);
          if (mode === 'classic') {
            ctx.textAlign = 'center';
            ctx.font = '800 28px system-ui, sans-serif';
            ctx.fillStyle = '#22d3ee';
            ctx.fillText(String(pScore), W / 2 - 50, 36);
            ctx.fillStyle = '#f43f5e';
            ctx.fillText(String(aScore), W / 2 + 50, 36);
          } else if (mode === 'survival') {
            ctx.textAlign = 'center';
            ctx.fillStyle = '#94a3b8';
            ctx.font = '700 14px system-ui, sans-serif';
            ctx.fillText(`RALLY ${rally} · BEST ${bestRally}`, W / 2, 32);
          } else {
            ctx.textAlign = 'center';
            ctx.fillStyle = timeLeft < 12 ? '#f43f5e' : '#94a3b8';
            ctx.font = '700 15px system-ui, sans-serif';
            const left = blocks.filter((b) => b.hp > 0).length;
            ctx.fillText(`⏱ ${timeLeft.toFixed(1)}s · BLOCKS ${left}`, W / 2, 32);
          }
          ctx.textAlign = 'right';
          ctx.fillStyle = '#94a3b8';
          ctx.font = '600 13px system-ui, sans-serif';
          ctx.fillText(`BEST ${best}`, W - 20, 32);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#080e24';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score}`, 20, 30);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(P_X, playerY - P_H / 2, P_W, P_H);
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(AI_X, aiY - P_H / 2, P_W, P_H);
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(ballX, ballY, R, 0, Math.PI * 2); ctx.fill();
      }

      if (selecting) {
        ctx.fillStyle = 'rgba(4,7,20,.86)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('PADDLE CLASH', W / 2, H / 2 - 40);
        MODES.forEach((m, i) => {
          const bx = 70 + i * 230;
          const by = H / 2 - 10;
          const active = i === modeIdx;
          ctx.fillStyle = active ? 'rgba(34,211,238,.18)' : 'rgba(148,163,184,.12)';
          ctx.strokeStyle = active ? '#22d3ee' : 'rgba(148,163,184,.4)';
          ctx.lineWidth = 2;
          ctx.fillRect(bx, by, 210, 120);
          ctx.strokeRect(bx, by, 210, 120);
          ctx.fillStyle = active ? '#22d3ee' : '#e2e8f0';
          ctx.font = '700 15px system-ui, sans-serif';
          ctx.fillText(m.label.split(' · ')[0], bx + 105, by + 40);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '12px system-ui, sans-serif';
          ctx.fillText(m.label.split(' · ')[1] || '', bx + 105, by + 62);
          ctx.font = '11px system-ui, sans-serif';
          ctx.fillText(m.hint, bx + 105, by + 88);
        });
        ctx.fillStyle = '#94a3b8';
        ctx.font = '14px system-ui, sans-serif';
        ctx.fillText('← → / A D to choose · Space to start · click a card', W / 2, H / 2 + 150);
      } else if (ended) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`Game Over — Score ${score}`, W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Tap or press Space / Restart to play again', W / 2, H / 2 + 26);
      } else if (paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Press P or Pause to resume', W / 2, H / 2 + 26);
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
        canvas.removeEventListener('pointermove', onPointer);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (action === 'left') { down ? keys.add('ArrowLeft') : keys.delete('ArrowLeft'); }
        if (action === 'right') { down ? keys.add('ArrowRight') : keys.delete('ArrowRight'); }
        if (action === 'jump' && down && ended) reset();
      }
    };
  }
};
export default engine;
