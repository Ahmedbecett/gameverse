import { setupCanvas, W, H, rafLoop, type EngineModule, type EngineHandle } from '../engine-types';

/* Pixel Trail — original GameVerse 2D platformer: 3 trails, collect cores, reach the portal. */
type Level = { platforms: [number, number, number][]; cores: [number, number][]; portal: [number, number]; spikes: [number, number][]; width: number };

const LEVELS: Level[] = [
  { width: 2200, platforms: [[0, 400, 500], [560, 380, 260], [900, 330, 240], [1220, 380, 300], [1600, 330, 260], [1940, 380, 260]], cores: [[620, 330], [980, 280], [1300, 330], [1680, 280]], portal: [2100, 320], spikes: [[830, 430], [1530, 430]] },
  { width: 2400, platforms: [[0, 400, 380], [440, 350, 180], [700, 300, 160], [940, 250, 160], [1180, 300, 180], [1440, 350, 180], [1700, 300, 160], [1940, 250, 160], [2160, 350, 240]], cores: [[480, 300], [760, 250], [1000, 200], [1240, 250], [1760, 250], [2000, 200]], portal: [2300, 290], spikes: [[640, 430], [1120, 430], [1620, 430]] },
  { width: 2600, platforms: [[0, 400, 300], [360, 340, 140], [560, 280, 120], [740, 220, 120], [920, 280, 120], [1100, 340, 140], [1300, 280, 120], [1480, 220, 120], [1660, 280, 120], [1840, 340, 140], [2040, 280, 120], [2220, 340, 140], [2400, 390, 200]], cores: [[400, 290], [600, 230], [780, 170], [960, 230], [1340, 230], [1520, 170], [1700, 230], [2080, 230]], portal: [2520, 330], spikes: [[500, 430], [1000, 430], [1500, 430], [2000, 430]] }
];

const engine: EngineModule = {
  start(canvas, hooks): EngineHandle {
    const ctx = setupCanvas(canvas);
    const keys = { left: false, right: false };
    let levelIdx = 0, coresTaken: boolean[] = [], px = 40, py = 300, vx = 0, vy = 0, grounded = false, jumpQueued = false;
    let score = 0, ended = false, camX = 0;

    function loadLevel(i: number) {
      levelIdx = i;
      coresTaken = LEVELS[i].cores.map(() => false);
      px = 40; py = 300; vx = 0; vy = 0;
    }
    function reset() { score = 0; ended = false; loadLevel(0); hooks.onScore(0); }

    function physics(dt: number) {
      const L = LEVELS[levelIdx];
      const speed = 260;
      vx = (keys.right ? speed : 0) - (keys.left ? speed : 0);
      if (jumpQueued && grounded) { vy = -560; grounded = false; }
      jumpQueued = false;
      vy += 1400 * dt;
      px += vx * dt; py += vy * dt;
      px = Math.max(0, Math.min(L.width - 30, px));
      grounded = false;
      for (const [x, y, w] of L.platforms) {
        if (px + 26 > x && px < x + w && py + 40 >= y && py + 40 <= y + 26 && vy >= 0) { py = y - 40; vy = 0; grounded = true; }
      }
      if (py > H + 80) { score = Math.max(0, score - 50); hooks.onScore(score); loadLevel(levelIdx); return; }
      for (const [x, y] of L.spikes) {
        if (px + 26 > x && px < x + 40 && py + 40 > y) { score = Math.max(0, score - 50); hooks.onScore(score); loadLevel(levelIdx); return; }
      }
      L.cores.forEach(([x, y], i) => {
        if (!coresTaken[i] && Math.abs(px + 13 - x) < 30 && Math.abs(py + 20 - y) < 34) {
          coresTaken[i] = true; score += 100; hooks.onScore(score);
        }
      });
      const [portX, portY] = L.portal;
      if (coresTaken.every(Boolean) && Math.abs(px - portX) < 40 && Math.abs(py - portY) < 60) {
        score += 500; hooks.onScore(score);
        if (levelIdx === LEVELS.length - 1) { ended = true; hooks.onEnd(score); }
        else loadLevel(levelIdx + 1);
      }
      camX = Math.max(0, Math.min(L.width - W, px - W / 2));
    }

    function draw() {
      const L = LEVELS[levelIdx];
      ctx.clearRect(0, 0, W, H);
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#0a0f24'); sky.addColorStop(1, '#131c3d');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(-camX, 0);
      ctx.fillStyle = '#1d2a55';
      for (const [x, y, w] of L.platforms) { ctx.beginPath(); ctx.roundRect(x, y, w, 22, 6); ctx.fill(); }
      ctx.fillStyle = '#f87171';
      for (const [x, y] of L.spikes) {
        ctx.beginPath(); ctx.moveTo(x, y + 30); ctx.lineTo(x + 20, y); ctx.lineTo(x + 40, y + 30); ctx.closePath(); ctx.fill();
      }
      L.cores.forEach(([x, y], i) => {
        if (coresTaken[i]) return;
        ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.arc(x - 3, y - 3, 3, 0, Math.PI * 2); ctx.fill();
      });
      const [portX, portY] = L.portal;
      ctx.strokeStyle = coresTaken.every(Boolean) ? '#22c55e' : '#3b4a7d';
      ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(portX + 15, portY + 20, 22, 38, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#a855f7'; ctx.beginPath(); ctx.roundRect(px, py, 26, 40, 6); ctx.fill();
      ctx.fillStyle = '#e8ecff'; ctx.fillRect(px + 6, py + 10, 5, 5); ctx.fillRect(px + 15, py + 10, 5, 5);
      ctx.restore();
      ctx.fillStyle = '#93a0c9'; ctx.font = '14px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText(`Trail ${levelIdx + 1}/${LEVELS.length}  •  Cores ${coresTaken.filter(Boolean).length}/${coresTaken.length}  •  Score ${score}`, 16, 12);
      if (ended) {
        ctx.fillStyle = 'rgba(4,6,14,.78)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#22c55e'; ctx.font = 'bold 38px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('All trails complete!', W / 2, H / 2 - 8);
        ctx.fillStyle = '#e8ecff'; ctx.font = '18px sans-serif';
        ctx.fillText(`Final score ${score}`, W / 2, H / 2 + 28);
      }
    }

    function onKey(e: KeyboardEvent) {
      if (['ArrowLeft', 'a', 'A'].includes(e.key)) { keys.left = e.type === 'keydown'; e.preventDefault(); }
      if (['ArrowRight', 'd', 'D'].includes(e.key)) { keys.right = e.type === 'keydown'; e.preventDefault(); }
      if ([' ', 'ArrowUp', 'w', 'W'].includes(e.key) && e.type === 'keydown') { jumpQueued = true; e.preventDefault(); }
    }
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    const loop = rafLoop((dt) => { if (!ended) physics(dt); draw(); });
    reset();
    return {
      restart: reset,
      stop: () => { loop.stop(); window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); },
      input: (action, down) => {
        if (action === 'left') keys.left = down;
        if (action === 'right') keys.right = down;
        if (action === 'jump' && down) jumpQueued = true;
      }
    };
  }
};
export default engine;
