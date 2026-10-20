import { setupCanvas, W, H, type EngineModule } from '../engine-types';

/* NumFuse — original GameVerse sliding-merge puzzle (2-4-8-…-2048). */
const N = 4;
const TILE = ['#1b2450', '#27407c', '#2f5fa8', '#38bdf8', '#22c55e', '#a3e635', '#f59e0b', '#fb7185', '#f472b6', '#a855f7', '#7c3aed', '#4c1d95'];

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    let grid: number[][] = [];
    let score = 0;
    let over = false;

    function newTile() {
      const empty: [number, number][] = [];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!grid[y][x]) empty.push([y, x]);
      if (!empty.length) return;
      const [y, x] = empty[Math.floor(Math.random() * empty.length)];
      grid[y][x] = Math.random() < 0.9 ? 2 : 4;
    }
    function reset() {
      grid = Array.from({ length: N }, () => Array(N).fill(0));
      score = 0; over = false;
      newTile(); newTile();
      hooks.onScore(0); draw();
    }
    function canMove(): boolean {
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        if (!grid[y][x]) return true;
        if (x + 1 < N && grid[y][x] === grid[y][x + 1]) return true;
        if (y + 1 < N && grid[y][x] === grid[y + 1][x]) return true;
      }
      return false;
    }
    function slide(row: number[]): { row: number[]; gained: number } {
      const vals = row.filter((v) => v);
      const out: number[] = [];
      let gained = 0;
      for (let i = 0; i < vals.length; i++) {
        if (vals[i] === vals[i + 1]) { out.push(vals[i] * 2); gained += vals[i] * 2; i++; }
        else out.push(vals[i]);
      }
      while (out.length < N) out.push(0);
      return { row: out, gained };
    }
    function move(dir: 'left' | 'right' | 'up' | 'down') {
      if (over) return;
      const before = JSON.stringify(grid);
      let gained = 0;
      const get = (i: number, j: number) => {
        if (dir === 'left') return grid[i][j];
        if (dir === 'right') return grid[i][N - 1 - j];
        if (dir === 'up') return grid[j][i];
        return grid[N - 1 - j][i];
      };
      const set = (i: number, j: number, v: number) => {
        if (dir === 'left') grid[i][j] = v;
        else if (dir === 'right') grid[i][N - 1 - j] = v;
        else if (dir === 'up') grid[j][i] = v;
        else grid[N - 1 - j][i] = v;
      };
      for (let i = 0; i < N; i++) {
        const row = Array.from({ length: N }, (_, j) => get(i, j));
        const r = slide(row);
        gained += r.gained;
        r.row.forEach((v, j) => set(i, j, v));
      }
      if (JSON.stringify(grid) !== before) {
        score += gained;
        hooks.onScore(score);
        newTile();
        if (!canMove()) { over = true; hooks.onEnd(score); }
        draw();
      }
    }
    function draw() {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#070b18'; ctx.fillRect(0, 0, W, H);
      const size = 92, gap = 12, ox = (W - (N * size + (N - 1) * gap)) / 2, oy = (H - (N * size + (N - 1) * gap)) / 2 + 10;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const px = ox + x * (size + gap), py = oy + y * (size + gap);
        const v = grid[y][x];
        ctx.fillStyle = v ? TILE[Math.min(Math.log2(v), TILE.length - 1)] : '#0e1630';
        ctx.strokeStyle = '#23305c';
        ctx.beginPath(); ctx.roundRect(px, py, size, size, 12); ctx.fill(); ctx.stroke();
        if (v) {
          ctx.fillStyle = '#ffffff'; ctx.font = `bold ${v > 999 ? 26 : 32}px sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(String(v), px + size / 2, py + size / 2);
        }
      }
      ctx.fillStyle = '#93a0c9'; ctx.font = '15px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText(`Score: ${score}`, 16, 14);
      if (over) {
        ctx.fillStyle = 'rgba(4,6,14,.75)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 40px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('Game over', W / 2, H / 2 - 10);
        ctx.fillStyle = '#e8ecff'; ctx.font = '18px sans-serif';
        ctx.fillText(`Final score ${score} — press Restart`, W / 2, H / 2 + 26);
      }
    }
    function onKey(e: KeyboardEvent) {
      const m: Record<string, 'left' | 'right' | 'up' | 'down'> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
      const dir = m[e.key];
      if (dir) { e.preventDefault(); move(dir); }
    }
    let tx = 0, ty = 0;
    function onTouchStart(e: TouchEvent) { const t0 = e.touches[0]; tx = t0.clientX; ty = t0.clientY; }
    function onTouchEnd(e: TouchEvent) {
      const t0 = e.changedTouches[0];
      const dx = t0.clientX - tx, dy = t0.clientY - ty;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      e.preventDefault();
      move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    }
    window.addEventListener('keydown', onKey);
    canvas.addEventListener('touchstart', onTouchStart, { passive: true });
    canvas.addEventListener('touchend', onTouchEnd, { passive: false });
    reset();
    return {
      restart: reset,
      stop: () => { window.removeEventListener('keydown', onKey); canvas.removeEventListener('touchstart', onTouchStart); canvas.removeEventListener('touchend', onTouchEnd); }
    };
  }
};
export default engine;
