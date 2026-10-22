import { setupCanvas, W, H, rafLoop, type EngineModule, type EngineHandle } from '../engine-types';
import { audio, bestScore, glowText, plainText, Particles, seeded, starField, drawStars, overlayPanel, CREDIT, rr } from '../fx';

/* Brick Storm — original neon breakout by GameVerse Studio (Ahmed Becetti).
   Mouse, ←/→ or the on-screen buttons move the paddle; break every brick to
   advance a storm level (faster ball, fresh wall). Violet bricks take two hits
   and pay double. Angle your rebounds off the paddle edge. 3 balls per run. */

const COLS = 10, ROWS = 6, BW = (W - 96) / COLS, BH = 22, OX = 48, OY = 64;
type Brick = { x: number; y: number; hp: number; alive: boolean; hue: number };

const engine: EngineModule = {
  start(canvas, hooks): EngineHandle {
    const ctx = setupCanvas(canvas);
    const stars = starField(77, 90, W, H);
    const rnd = seeded(4242);
    const P = new Particles();

    let mode: 'title' | 'run' | 'dead' = 'title';
    let paused = false;
    let score = 0, lives = 3, level = 1, time = 0, bannerT = 0, banner = '', shake = 0;
    let px = W / 2, holdL = false, holdR = false, mouseX: number | null = null;
    let bx = W / 2, by = H - 90, vx = 0, vy = 0, speed = 330, stuck = true;
    let trail: { x: number; y: number }[] = [];
    let bricks: Brick[] = [];
    const best = bestScore.get('brick-storm');

    const buildWall = () => {
      bricks = [];
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        bricks.push({ x: OX + c * BW, y: OY + r * BH, hp: r < 2 ? 2 : 1, alive: true, hue: (r * 40 + c * 6 + rnd() * 20) % 360 });
      }
    };
    const resetBall = () => { stuck = true; bx = px; by = H - 62; vx = 0; vy = 0; trail = []; };
    const reset = () => {
      score = 0; lives = 3; level = 1; speed = 330; time = 0; px = W / 2;
      buildWall(); resetBall(); hooks.onScore(0);
    };
    const startRun = () => { audio.unlock(); reset(); mode = 'run'; };
    const launch = () => { const a = -Math.PI / 2 + (Math.random() - 0.5) * 0.7; vx = Math.cos(a) * speed; vy = Math.sin(a) * speed; stuck = false; audio.beep(300, 0.06, 'square', 0.04); };
    const endRun = () => { mode = 'dead'; bestScore.submit('brick-storm', score); hooks.onEnd(score); audio.chord([392, 294, 220], 0.24, 'sawtooth', 0.03); };

    const update = (dt: number) => {
      time += dt;
      if (bannerT > 0) bannerT -= dt;
      if (shake > 0) shake = Math.max(0, shake - dt * 30);
      const pv = 540;
      if (holdL) px -= pv * dt;
      if (holdR) px += pv * dt;
      if (mouseX !== null) px += (mouseX - px) * Math.min(1, dt * 18);
      px = Math.max(60, Math.min(W - 60, px));
      if (stuck) { bx = px; by = H - 62; }
      else {
        bx += vx * dt; by += vy * dt;
        trail.unshift({ x: bx, y: by }); if (trail.length > 10) trail.pop();
        if (bx < 10) { bx = 10; vx = Math.abs(vx); audio.beep(240, 0.04, 'square', 0.03); }
        if (bx > W - 10) { bx = W - 10; vx = -Math.abs(vx); audio.beep(240, 0.04, 'square', 0.03); }
        if (by < 10) { by = 10; vy = Math.abs(vy); audio.beep(240, 0.04, 'square', 0.03); }
        // paddle
        if (vy > 0 && by > H - 52 && by < H - 34 && Math.abs(bx - px) < 62) {
          const off = (bx - px) / 62;
          const a = -Math.PI / 2 + off * 1.05;
          vx = Math.cos(a) * speed; vy = Math.sin(a) * speed;
          by = H - 52; audio.beep(330, 0.05, 'triangle', 0.04);
          P.burst(bx, by + 6, 6, ['#22d3ee', '#67e8f9'], 120, 200, 2);
        }
        if (by > H + 20) {
          lives--; shake = 9; audio.beep(180, 0.22, 'sawtooth', 0.05, 70);
          if (lives <= 0) { endRun(); return; }
          resetBall();
        }
        // bricks
        for (const b of bricks) {
          if (!b.alive) continue;
          if (bx + 8 > b.x && bx - 8 < b.x + BW - 4 && by + 8 > b.y && by - 8 < b.y + BH) {
            const overlapX = Math.min(bx + 8 - b.x, b.x + BW - 4 - (bx - 8));
            const overlapY = Math.min(by + 8 - b.y, b.y + BH - (by - 8));
            if (overlapX < overlapY) vx = bx < b.x + (BW - 4) / 2 ? -Math.abs(vx) : Math.abs(vx);
            else vy = by < b.y + BH / 2 ? -Math.abs(vy) : Math.abs(vy);
            b.hp--;
            if (b.hp <= 0) {
              b.alive = false;
              const gain = 10 + (level - 1) * 2 + (b.y < OY + 2 * BH ? 10 : 0);
              score += gain; hooks.onScore(score);
              P.burst(b.x + BW / 2, b.y + BH / 2, 14, [`hsl(${b.hue} 90% 65%)`, '#e2e8f0'], 170, 260, 2.6);
              audio.beep(500 + (ROWS * COLS - bricks.filter((x) => x.alive).length) * 6, 0.05, 'square', 0.04);
            } else {
              P.burst(bx, by, 6, ['#a78bfa', '#ddd6fe'], 120, 200, 2);
              audio.beep(420, 0.04, 'square', 0.035);
            }
            break;
          }
        }
        if (bricks.every((b) => !b.alive)) {
          level++; speed *= 1.08; buildWall(); resetBall();
          banner = `STORM ${level}`; bannerT = 1.6;
          audio.chord([523, 659, 784, 1046], 0.16, 'triangle', 0.03);
        }
      }
      P.update(dt);
    };

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0a0416'); g.addColorStop(0.55, '#160a33'); g.addColorStop(1, '#05020c');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.save();
      if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      drawStars(ctx, stars, time);

      for (const b of bricks) {
        if (!b.alive) continue;
        const col = b.hp === 2 ? '#a78bfa' : `hsl(${b.hue} 85% 60%)`;
        ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 10;
        rr(ctx, b.x + 2, b.y + 2, BW - 8, BH - 6, 5); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,.22)'; rr(ctx, b.x + 2, b.y + 2, BW - 8, 6, 4); ctx.fill();
      }

      // paddle
      ctx.fillStyle = '#22d3ee'; ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 16;
      rr(ctx, px - 55, H - 40, 110, 14, 7); ctx.fill();
      ctx.shadowBlur = 0; ctx.fillStyle = '#0b1220'; rr(ctx, px - 40, H - 36, 80, 6, 3); ctx.fill();

      // ball + trail
      trail.forEach((t, i) => {
        ctx.fillStyle = `rgba(232,121,249,${0.3 * (1 - i / trail.length)})`;
        ctx.beginPath(); ctx.arc(t.x, t.y, 7 - i * 0.5, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = '#f0abfc'; ctx.shadowColor = '#e879f9'; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.arc(bx, by, 8, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0; ctx.fillStyle = '#fdf4ff'; ctx.beginPath(); ctx.arc(bx - 2, by - 2, 3, 0, Math.PI * 2); ctx.fill();
      P.draw(ctx);
      ctx.restore();

      glowText(ctx, String(score), W - 24, 34, 26, '#e879f9', 16, 'right');
      plainText(ctx, `STORM ${level}`, 60, 32, 14, '#a78bfa', 'center', 700);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < lives ? '#f0abfc' : 'rgba(148,163,184,.25)';
        ctx.beginPath(); ctx.arc(24 + i * 22, 26, 7, 0, Math.PI * 2); ctx.fill();
      }
      if (bannerT > 0) glowText(ctx, banner, W / 2, H / 2 - 40, 34, '#22d3ee', 24);
      if (mode === 'run' && stuck) plainText(ctx, 'Tap / Space / click to launch', W / 2, H - 90, 13, '#67e8f9');

      if (mode === 'title' || mode === 'dead') {
        overlayPanel(ctx, W / 2 - 210, H / 2 - 108, 420, 216);
        glowText(ctx, 'BRICK STORM', W / 2, H / 2 - 62, 34, '#e879f9', 24);
        plainText(ctx, mode === 'dead' ? `Wall cleared to storm ${level} — score ${score}` : 'Neon breakout, GameVerse original', W / 2, H / 2 - 26, 15, '#e2e8f0');
        plainText(ctx, 'Mouse, ←/→ or on-screen buttons move the paddle', W / 2, H / 2 + 2, 13, '#94a3b8');
        plainText(ctx, 'Violet bricks: 2 hits, double points', W / 2, H / 2 + 24, 13, '#94a3b8');
        plainText(ctx, `Best ${Math.max(best, score)}`, W / 2, H / 2 + 52, 14, '#fde047');
        plainText(ctx, mode === 'dead' ? 'Press any key to rebuild' : 'Press any key or tap to start', W / 2, H / 2 + 80, 13, '#67e8f9');
        plainText(ctx, CREDIT, W / 2, H - 12, 10, 'rgba(148,163,184,.7)');
      }
    };

    const loop = rafLoop((dt) => { if (!paused && mode === 'run') update(dt); draw(); });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (mode !== 'run') { startRun(); return; }
      if (e.key === 'ArrowLeft') holdL = true;
      else if (e.key === 'ArrowRight') holdR = true;
      else if (e.key === ' ' && stuck) launch();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') holdL = false;
      if (e.key === 'ArrowRight') holdR = false;
    };
    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      mouseX = ((e.clientX - r.left) / r.width) * W;
    };
    const onPointer = () => { if (mode !== 'run') startRun(); else if (stuck) launch(); };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onPointer);

    return {
      restart() { audio.unlock(); reset(); mode = 'run'; },
      stop() { loop.stop(); window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerdown', onPointer); },
      pause() { paused = !paused; },
      input(action, down) {
        if (mode !== 'run' && down) { startRun(); return; }
        if (action === 'left') holdL = down;
        else if (action === 'right') holdR = down;
        else if (action === 'jump' && down && stuck) launch();
      }
    };
  }
};
export default engine;
