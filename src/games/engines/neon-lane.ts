import { setupCanvas, W, H, rafLoop, type EngineModule, type EngineHandle } from '../engine-types';

/* Neon Lane — original GameVerse arcade lane dodger. Survive the neon highway. */
const LANES = 4;
const laneX = (i: number) => (W / LANES) * i + W / LANES / 2;

const engine: EngineModule = {
  start(canvas, hooks): EngineHandle {
    const ctx = setupCanvas(canvas);
    let lane = 1, targetX = laneX(1), px = laneX(1);
    let traffic: { lane: number; y: number; h: number; color: string }[] = [];
    let speed = 220, dist = 0, spawnIn = 0.9, ended = false, t = 0;
    const COLORS = ['#f472b6', '#f59e0b', '#4ade80', '#60a5fa'];

    function reset() {
      lane = 1; targetX = laneX(1); px = targetX;
      traffic = []; speed = 220; dist = 0; spawnIn = 0.9; ended = false; t = 0;
      hooks.onScore(0);
    }
    function steer(dir: -1 | 1) {
      if (ended) return;
      lane = Math.max(0, Math.min(LANES - 1, lane + dir));
      targetX = laneX(lane);
    }
    function step(dt: number) {
      t += dt;
      speed = 220 + t * 9;
      dist += speed * dt;
      spawnIn -= dt;
      if (spawnIn <= 0) {
        spawnIn = Math.max(0.34, 1.05 - t * 0.012);
        const free = [0, 1, 2, 3].filter((l) => !traffic.some((c) => c.lane === l && c.y < 60));
        if (free.length > 1) {
          const l = free[Math.floor(Math.random() * free.length)];
          traffic.push({ lane: l, y: -90, h: 64, color: COLORS[Math.floor(Math.random() * COLORS.length)] });
        }
      }
      traffic.forEach((c) => { c.y += speed * dt; });
      traffic = traffic.filter((c) => c.y < H + 120);
      px += (targetX - px) * Math.min(1, dt * 14);
      const py = H - 90;
      for (const c of traffic) {
        if (c.lane === lane && c.y + c.h > py && c.y < py + 56) { ended = true; hooks.onEnd(Math.floor(dist / 10)); break; }
      }
      hooks.onScore(Math.floor(dist / 10));
    }
    function draw() {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#070b18'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#1d2a55'; ctx.lineWidth = 3; ctx.setLineDash([26, 22]); ctx.lineDashOffset = -((dist % 48));
      for (let i = 1; i < LANES; i++) { ctx.beginPath(); ctx.moveTo((W / LANES) * i, 0); ctx.lineTo((W / LANES) * i, H); ctx.stroke(); }
      ctx.setLineDash([]);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(6, H); ctx.moveTo(W - 6, 0); ctx.lineTo(W - 6, H); ctx.stroke();
      for (const c of traffic) {
        ctx.fillStyle = c.color; ctx.beginPath(); ctx.roundRect(laneX(c.lane) - 26, c.y, 52, c.h, 10); ctx.fill();
      }
      const py = H - 90;
      ctx.fillStyle = '#a855f7'; ctx.beginPath(); ctx.roundRect(px - 26, py, 52, 56, 12); ctx.fill();
      ctx.fillStyle = '#e0f2fe'; ctx.fillRect(px - 16, py + 10, 32, 12);
      ctx.fillStyle = '#93a0c9'; ctx.font = '15px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText(`Score ${Math.floor(dist / 10)}  •  Speed ${Math.round(speed)}`, 16, 12);
      if (ended) {
        ctx.fillStyle = 'rgba(4,6,14,.78)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#f87171'; ctx.font = 'bold 40px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('Crashed!', W / 2, H / 2 - 8);
        ctx.fillStyle = '#e8ecff'; ctx.font = '18px sans-serif';
        ctx.fillText(`Final score ${Math.floor(dist / 10)}`, W / 2, H / 2 + 28);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.type !== 'keydown') return;
      if (['ArrowLeft', 'a', 'A'].includes(e.key)) { steer(-1); e.preventDefault(); }
      if (['ArrowRight', 'd', 'D'].includes(e.key)) { steer(1); e.preventDefault(); }
    }
    function onTap(e: TouchEvent | MouseEvent) {
      const r = canvas.getBoundingClientRect();
      const cx = 'touches' in e ? e.touches[0]?.clientX ?? e.changedTouches[0].clientX : e.clientX;
      const x = ((cx - r.left) / r.width) * W;
      steer(x < W / 2 ? -1 : 1);
    }
    window.addEventListener('keydown', onKey);
    canvas.addEventListener('touchstart', onTap, { passive: true });
    canvas.addEventListener('mousedown', onTap);
    const loop = rafLoop((dt) => { if (!ended) step(dt); draw(); });
    reset();
    return {
      restart: reset,
      stop: () => { loop.stop(); window.removeEventListener('keydown', onKey); canvas.removeEventListener('touchstart', onTap); canvas.removeEventListener('mousedown', onTap); },
      input: (action, down) => { if (down && action === 'left') steer(-1); if (down && action === 'right') steer(1); }
    };
  }
};
export default engine;
