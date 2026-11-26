import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';

/* Original arcade game: catch stars and dodge meteors using keyboard or touch. */
const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    let x = W / 2, score = 0, lives = 3, elapsed = 0, spawn = 0;
    let paused = false, ended = false, left = false, right = false;
    let objects: { x: number; y: number; speed: number; meteor: boolean }[] = [];
    const reset = () => {
      x = W / 2; score = 0; lives = 3; elapsed = 0; spawn = 0;
      paused = false; ended = false; left = false; right = false; objects = [];
      hooks.onScore(0);
    };
    const key = (e: KeyboardEvent) => {
      const down = e.type === 'keydown';
      if (['ArrowLeft', 'a', 'A'].includes(e.key)) { left = down; e.preventDefault(); }
      if (['ArrowRight', 'd', 'D'].includes(e.key)) { right = down; e.preventDefault(); }
    };
    const pointer = (e: PointerEvent) => {
      if (e.type === 'pointermove' && e.buttons === 0) return;
      const rect = canvas.getBoundingClientRect();
      x = Math.max(25, Math.min(W - 25, (e.clientX - rect.left) * W / rect.width));
    };
    window.addEventListener('keydown', key); window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', pointer); canvas.addEventListener('pointermove', pointer);
    const loop = rafLoop((dt) => {
      if (!paused && !ended) {
        elapsed += dt; spawn -= dt;
        x = Math.max(25, Math.min(W - 25, x + ((right ? 1 : 0) - (left ? 1 : 0)) * 380 * dt));
        if (spawn <= 0) {
          objects.push({ x: 25 + Math.random() * (W - 50), y: -20, speed: 120 + Math.min(elapsed * 2, 120), meteor: Math.random() < 0.35 });
          spawn = Math.max(0.38, 0.85 - elapsed * 0.005);
        }
        for (const o of objects) {
          o.y += o.speed * dt;
          if (o.y > H - 65 && o.y < H - 20 && Math.abs(o.x - x) < 35) {
            o.y = H + 50;
            if (o.meteor) lives--; else { score += 10; hooks.onScore(score); }
          }
        }
        objects = objects.filter((o) => o.y < H + 30);
        if (lives <= 0) { ended = true; hooks.onEnd(score); }
      }
      ctx.fillStyle = '#080e24'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#b9c8ff'; ctx.font = '20px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(`Stars: ${score}   Lives: ${lives}`, 20, 30);
      for (const o of objects) {
        ctx.beginPath(); ctx.arc(o.x, o.y, o.meteor ? 15 : 11, 0, Math.PI * 2);
        ctx.fillStyle = o.meteor ? '#fb7185' : '#facc15'; ctx.fill();
      }
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(x - 30, H - 50, 60, 20);
      if (ended || paused) {
        ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(ended ? 'Game over — press Restart' : 'Paused', W / 2, H / 2);
      }
    });
    reset();
    return {
      restart: reset,
      stop() { loop.stop(); window.removeEventListener('keydown', key); window.removeEventListener('keyup', key); canvas.removeEventListener('pointerdown', pointer); canvas.removeEventListener('pointermove', pointer); },
      pause() { paused = !paused; }
    };
  }
};
export default engine;
