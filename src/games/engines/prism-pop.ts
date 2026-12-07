import { setupCanvas, rafLoop, W, H, type EngineModule, type EngineHandle } from '../engine-types';
import { audio, bestScore, rr, glowText, plainText, Particles, starField, drawStars, overlayPanel, CREDIT } from '../fx';

/* Prism Pop — Original Bubble Shooter by GameVerse Studio (Ahmed Becetti).
   Hex-grid bubble shooter with wall-bounce laser trajectory preview, color-cluster
   flood-fill popping, disconnected floating avalanche bonuses, swapper queue,
   progressive ceiling drops, and multi-stage clears. */

const COLS = 13;
const MAX_ROWS = 12;
const R = 16;
const DX = R * 2;
const DY = Math.round(R * 1.74);
const FIELD_W = COLS * DX + R;
const FX = Math.round((W - FIELD_W) / 2);
const FY = 34;
const LAUNCH_Y = H - 36;
const LAUNCH_X = W / 2;

const PALETTE: [string, string, string][] = [
  ['#fecdd3', '#f43f5e', '#881337'], // Ruby
  ['#bae6fd', '#0ea5e9', '#0c4a6e'], // Cyan
  ['#bbf7d0', '#10b981', '#064e3b'], // Emerald
  ['#fef08a', '#eab308', '#713f12'], // Gold
  ['#e9d5ff', '#a855f7', '#581c87'], // Violet
  ['#fed7aa', '#f97316', '#7c2d12']  // Amber
];

type Shot = { x: number; y: number; vx: number; vy: number; col: number };
type Falling = { x: number; y: number; vx: number; vy: number; col: number };
type FloatText = { x: number; y: number; txt: string; col: string; life: number };

const engine: EngineModule = {
  start(canvas, hooks): EngineHandle {
    const ctx = setupCanvas(canvas);
    const P = new Particles();
    const stars = starField(9012, 55, W, H);

    let grid: number[][] = [];
    let level = 1;
    let score = 0;
    let best = bestScore.get('prism-pop');
    let curCol = 0;
    let nextCol = 1;
    let aim = -Math.PI / 2;
    let shot: Shot | null = null;
    let falling: Falling[] = [];
    let floats: FloatText[] = [];
    let shotsUntilDrop = 7;
    let maxColors = 4;
    let paused = false;
    let mode: 'play' | 'clear' | 'over' = 'play';
    let time = 0;
    let keys = { left: false, right: false };

    const rowCols = (r: number) => (r % 2 === 0 ? COLS : COLS - 1);
    const cellPos = (r: number, c: number) => ({
      x: FX + R + c * DX + (r % 2 === 1 ? R : 0),
      y: FY + R + r * DY
    });

    const activeColors = (): number[] => {
      const s = new Set<number>();
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let c = 0; c < rowCols(r); c++) {
          if (grid[r]?.[c] >= 0) s.add(grid[r][c]);
        }
      }
      if (s.size === 0) {
        for (let i = 0; i < maxColors; i++) s.add(i);
      }
      return [...s];
    };

    const pickColor = () => {
      const avail = activeColors();
      return avail[(Math.random() * avail.length) | 0];
    };

    const neighbors = (r: number, c: number): [number, number][] => {
      const odd = r % 2 === 1;
      const cand: [number, number][] = [
        [r, c - 1],
        [r, c + 1],
        [r - 1, odd ? c : c - 1],
        [r - 1, odd ? c + 1 : c],
        [r + 1, odd ? c : c - 1],
        [r + 1, odd ? c + 1 : c]
      ];
      return cand.filter(([nr, nc]) => nr >= 0 && nr < MAX_ROWS && nc >= 0 && nc < rowCols(nr));
    };

    const buildLevel = (lv: number, resetScore: boolean) => {
      level = lv;
      maxColors = Math.min(PALETTE.length, 3 + Math.min(3, lv));
      if (resetScore) {
        score = 0;
        hooks.onScore(0);
      }
      grid = Array.from({ length: MAX_ROWS }, (_, r) =>
        Array.from({ length: rowCols(r) }, () => (r < Math.min(6, 4 + ((lv - 1) >> 1)) ? (Math.random() * maxColors) | 0 : -1))
      );
      curCol = pickColor();
      nextCol = pickColor();
      shotsUntilDrop = Math.max(5, 8 - ((lv - 1) >> 1));
      shot = null;
      falling = [];
      floats = [];
      mode = 'play';
    };

    const swapColors = () => {
      if (shot || mode !== 'play' || paused) return;
      const t = curCol;
      curCol = nextCol;
      nextCol = t;
      audio.beep(480, 0.06, 'sine', 0.035, 620);
    };

    const fire = () => {
      if (shot || mode !== 'play' || paused) return;
      const a = Math.max(-Math.PI + 0.18, Math.min(-0.18, aim));
      const spd = 690;
      shot = { x: LAUNCH_X, y: LAUNCH_Y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, col: curCol };
      curCol = nextCol;
      nextCol = pickColor();
      audio.beep(380, 0.08, 'triangle', 0.045, 640);
    };

    const pushRowDown = () => {
      // Check if bottom row has bubbles -> game over
      for (let c = 0; c < rowCols(MAX_ROWS - 1); c++) {
        if (grid[MAX_ROWS - 1][c] >= 0) {
          triggerGameOver();
          return;
        }
      }
      const nextGrid: number[][] = Array.from({ length: MAX_ROWS }, (_, r) => Array.from({ length: rowCols(r) }, () => -1));
      for (let c = 0; c < rowCols(0); c++) nextGrid[0][c] = (Math.random() * maxColors) | 0;
      for (let r = 1; r < MAX_ROWS; r++) {
        for (let c = 0; c < rowCols(r); c++) {
          const srcC = Math.min(c, rowCols(r - 1) - 1);
          nextGrid[r][c] = grid[r - 1][srcC];
        }
      }
      grid = nextGrid;
      audio.beep(190, 0.12, 'sawtooth', 0.035, 130);
      checkDangerLine();
    };

    const triggerGameOver = () => {
      if (mode === 'over') return;
      mode = 'over';
      if (score > best) { best = score; bestScore.submit('prism-pop', score); }
      audio.chord([260, 196, 146], 0.25, 'sawtooth', 0.045);
      hooks.onEnd(score);
    };

    const checkDangerLine = () => {
      for (let c = 0; c < rowCols(MAX_ROWS - 1); c++) {
        if (grid[MAX_ROWS - 1][c] >= 0) {
          triggerGameOver();
          return true;
        }
      }
      return false;
    };

    const settleShot = (sx: number, sy: number, col: number) => {
      let bestCell: [number, number] | null = null;
      let bestDist = Infinity;
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let c = 0; c < rowCols(r); c++) {
          if (grid[r][c] >= 0) continue;
          const p = cellPos(r, c);
          const d = Math.hypot(p.x - sx, p.y - sy);
          if (d < bestDist) {
            bestDist = d;
            bestCell = [r, c];
          }
        }
      }
      if (!bestCell) {
        triggerGameOver();
        return;
      }
      const [tr, tc] = bestCell;
      grid[tr][tc] = col;

      // Flood-fill matching color cluster
      const cluster: [number, number][] = [[tr, tc]];
      const seen = new Set<string>([`${tr},${tc}`]);
      for (let i = 0; i < cluster.length; i++) {
        const [cr, cc] = cluster[i];
        for (const [nr, nc] of neighbors(cr, cc)) {
          const k = `${nr},${nc}`;
          if (!seen.has(k) && grid[nr][nc] === col) {
            seen.add(k);
            cluster.push([nr, nc]);
          }
        }
      }

      if (cluster.length >= 3) {
        for (const [cr, cc] of cluster) {
          const p = cellPos(cr, cc);
          P.burst(p.x, p.y, 10, PALETTE[col], 170, 240, 3.2);
          grid[cr][cc] = -1;
        }
        // Find ceiling-anchored bubbles
        const anchored = new Set<string>();
        const q: [number, number][] = [];
        for (let c = 0; c < rowCols(0); c++) {
          if (grid[0][c] >= 0) {
            anchored.add(`0,${c}`);
            q.push([0, c]);
          }
        }
        for (let i = 0; i < q.length; i++) {
          const [cr, cc] = q[i];
          for (const [nr, nc] of neighbors(cr, cc)) {
            const k = `${nr},${nc}`;
            if (!anchored.has(k) && grid[nr][nc] >= 0) {
              anchored.add(k);
              q.push([nr, nc]);
            }
          }
        }
        let dropped = 0;
        for (let r = 0; r < MAX_ROWS; r++) {
          for (let c = 0; c < rowCols(r); c++) {
            const v = grid[r][c];
            if (v >= 0 && !anchored.has(`${r},${c}`)) {
              const p = cellPos(r, c);
              falling.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 90, vy: -60 - Math.random() * 60, col: v });
              grid[r][c] = -1;
              dropped++;
            }
          }
        }
        const pts = cluster.length * 25 + dropped * 45 + (cluster.length > 4 ? (cluster.length - 4) * 20 : 0);
        score += pts;
        if (score > best) { best = score; bestScore.submit('prism-pop', score); }
        hooks.onScore(score);
        const hp = cellPos(tr, tc);
        floats.push({ x: hp.x, y: hp.y, txt: dropped > 0 ? `+${pts} AVALANCHE!` : `+${pts}`, col: PALETTE[col][0], life: 0.95 });
        audio.chord(dropped > 0 ? [523, 659, 784, 1046] : [523, 659, 784], 0.14, 'triangle', 0.04);
      } else {
        audio.beep(260, 0.05, 'sine', 0.03);
        shotsUntilDrop--;
        if (shotsUntilDrop <= 0) {
          shotsUntilDrop = Math.max(4, 8 - ((level - 1) >> 1));
          pushRowDown();
        }
      }

      if (mode === 'over' || checkDangerLine()) return;

      // Check board clear
      let remaining = 0;
      for (let r = 0; r < MAX_ROWS; r++) for (let c = 0; c < rowCols(r); c++) if (grid[r][c] >= 0) remaining++;
      if (remaining === 0) {
        const bonus = 500 * level;
        score += bonus;
        if (score > best) { best = score; bestScore.submit('prism-pop', score); }
        hooks.onScore(score);
        mode = 'clear';
        audio.chord([523, 659, 784, 1046], 0.24, 'triangle', 0.05);
      } else {
        const avail = activeColors();
        if (!avail.includes(curCol)) curCol = pickColor();
        if (!avail.includes(nextCol)) nextCol = pickColor();
      }
    };

    const drawBubble = (bx: number, by: number, col: number, rad = R - 1) => {
      const [hi, mid, lo] = PALETTE[col % PALETTE.length];
      const g = ctx.createRadialGradient(bx - rad * 0.35, by - rad * 0.35, rad * 0.12, bx, by, rad);
      g.addColorStop(0, hi);
      g.addColorStop(0.55, mid);
      g.addColorStop(1, lo);
      ctx.save();
      ctx.shadowColor = mid;
      ctx.shadowBlur = 10;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(bx - rad * 0.32, by - rad * 0.34, rad * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const updateAimFromPointer = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || W);
      const py = ((e.clientY - rect.top) * H) / (rect.height || H);
      if (py < LAUNCH_Y - 12) {
        aim = Math.max(-Math.PI + 0.18, Math.min(-0.18, Math.atan2(py - LAUNCH_Y, px - LAUNCH_X)));
      }
      return { px, py };
    };

    const onPointerDown = (e: PointerEvent) => {
      audio.unlock();
      if (mode === 'clear') { buildLevel(level + 1, false); return; }
      if (mode === 'over') { buildLevel(1, true); return; }
      const { px, py } = updateAimFromPointer(e);
      if (Math.hypot(px - (LAUNCH_X - 78), py - LAUNCH_Y) < 26) {
        swapColors();
        return;
      }
      if (e.pointerType !== 'touch') fire();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (mode !== 'play' || paused) return;
      updateAimFromPointer(e);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && mode === 'play' && !paused) {
        const { px, py } = updateAimFromPointer(e);
        if (Math.hypot(px - (LAUNCH_X - 78), py - LAUNCH_Y) >= 26) fire();
      }
    };

    const onKey = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keys.left = down; e.preventDefault(); }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keys.right = down; e.preventDefault(); }
      if (down && (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W')) { e.preventDefault(); if (mode === 'clear') buildLevel(level + 1, false); else if (mode === 'over') buildLevel(1, true); else fire(); }
      if (down && (e.key === 'c' || e.key === 'C' || e.key === 'Shift')) { e.preventDefault(); swapColors(); }
      if (down && (e.key === 'p' || e.key === 'P')) paused = !paused;
    };

    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);

    buildLevel(1, true);

    const loop = rafLoop((dt) => {
      time += dt;
      if (!paused) {
        if (keys.left) aim = Math.max(-Math.PI + 0.18, aim - 1.85 * dt);
        if (keys.right) aim = Math.min(-0.18, aim + 1.85 * dt);

        if (shot && mode === 'play') {
          const steps = 3;
          const sdt = dt / steps;
          for (let s = 0; s < steps && shot; s++) {
            shot.x += shot.vx * sdt;
            shot.y += shot.vy * sdt;
            if (shot.x < FX + R) { shot.x = FX + R; shot.vx = Math.abs(shot.vx); audio.beep(330, 0.03, 'sine', 0.02); }
            if (shot.x > FX + FIELD_W - R) { shot.x = FX + FIELD_W - R; shot.vx = -Math.abs(shot.vx); audio.beep(330, 0.03, 'sine', 0.02); }
            let hit = shot.y <= FY + R;
            if (!hit) {
              for (let r = 0; r < MAX_ROWS && !hit; r++) {
                for (let c = 0; c < rowCols(r); c++) {
                  if (grid[r][c] < 0) continue;
                  const p = cellPos(r, c);
                  if (Math.hypot(p.x - shot.x, p.y - shot.y) <= R * 1.82) { hit = true; break; }
                }
              }
            }
            if (hit) {
              const cur = shot;
              shot = null;
              settleShot(cur.x, cur.y, cur.col);
            }
          }
        }

        for (const f of falling) {
          f.vy += 680 * dt;
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          if (f.y > H + 20) P.burst(f.x, H - 10, 6, PALETTE[f.col], 110, 180, 2.5);
        }
        falling = falling.filter((f) => f.y <= H + 20);
        for (const fl of floats) { fl.y -= 36 * dt; fl.life -= dt; }
        floats = floats.filter((fl) => fl.life > 0);
        P.update(dt);
      }

      // Render
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#090720');
      bg.addColorStop(0.6, '#120d31');
      bg.addColorStop(1, '#070b18');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      drawStars(ctx, stars, time, 0.65);

      // Playfield frame
      ctx.save();
      rr(ctx, FX - 4, FY - 6, FIELD_W + 8, H - FY - 4, 14);
      ctx.fillStyle = 'rgba(10, 15, 38, 0.76)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Danger threshold line
      const dangerY = FY + (MAX_ROWS - 1) * DY;
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
      ctx.beginPath();
      ctx.moveTo(FX, dangerY);
      ctx.lineTo(FX + FIELD_W, dangerY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Side HUD panels
      overlayPanel(ctx, 18, 44, FX - 34, 195);
      plainText(ctx, 'PRISM POP', 18 + (FX - 34) / 2, 68, 15, '#38bdf8', 'center', 800);
      plainText(ctx, `STAGE ${level}`, 18 + (FX - 34) / 2, 94, 13, '#cbd5e1', 'center', 700);
      plainText(ctx, 'SCORE', 18 + (FX - 34) / 2, 126, 11, '#94a3b8', 'center', 700);
      glowText(ctx, String(score), 18 + (FX - 34) / 2, 148, 22, '#a855f7', 12);
      plainText(ctx, `BEST ${best}`, 18 + (FX - 34) / 2, 180, 12, '#fde047', 'center', 700);
      plainText(ctx, `DROP IN ${shotsUntilDrop}`, 18 + (FX - 34) / 2, 212, 12, shotsUntilDrop <= 2 ? '#fb7185' : '#38bdf8', 'center', 700);

      const rx = FX + FIELD_W + 16;
      const rw = W - rx - 18;
      overlayPanel(ctx, rx, 44, rw, 170);
      plainText(ctx, 'HOW TO PLAY', rx + rw / 2, 68, 12, '#38bdf8', 'center', 800);
      plainText(ctx, 'Aim & Click/Tap', rx + rw / 2, 96, 11, '#cbd5e1', 'center', 600);
      plainText(ctx, 'Match 3+ Colors', rx + rw / 2, 118, 11, '#cbd5e1', 'center', 600);
      plainText(ctx, 'Drop Clusters!', rx + rw / 2, 140, 11, '#fde047', 'center', 700);
      plainText(ctx, '[C] Swap Orb', rx + rw / 2, 174, 11, '#94a3b8', 'center', 600);

      // Trajectory preview laser
      if (!shot && mode === 'play') {
        ctx.save();
        let lx = LAUNCH_X, ly = LAUNCH_Y;
        let vx = Math.cos(aim) * 14, vy = Math.sin(aim) * 14;
        ctx.fillStyle = PALETTE[curCol][1];
        for (let i = 0; i < 34; i++) {
          lx += vx; ly += vy;
          if (lx < FX + R) { lx = FX + R; vx = -vx; }
          if (lx > FX + FIELD_W - R) { lx = FX + FIELD_W - R; vx = -vx; }
          if (ly <= FY + R) break;
          let blocked = false;
          for (let r = 0; r < MAX_ROWS && !blocked; r++) {
            for (let c = 0; c < rowCols(r); c++) {
              if (grid[r][c] < 0) continue;
              const p = cellPos(r, c);
              if (Math.hypot(p.x - lx, p.y - ly) < R * 1.75) blocked = true;
            }
          }
          if (blocked) break;
          if (i % 2 === 0) {
            ctx.globalAlpha = Math.max(0.12, 0.72 - i * 0.018);
            ctx.beginPath();
            ctx.arc(lx, ly, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Bubbles on grid
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let c = 0; c < rowCols(r); c++) {
          const col = grid[r][c];
          if (col >= 0) {
            const p = cellPos(r, c);
            drawBubble(p.x, p.y, col);
          }
        }
      }
      for (const f of falling) drawBubble(f.x, f.y, f.col);
      if (shot) drawBubble(shot.x, shot.y, shot.col);

      // Cannon & Swap Queue
      ctx.save();
      ctx.translate(LAUNCH_X, LAUNCH_Y);
      ctx.rotate(aim + Math.PI / 2);
      ctx.fillStyle = '#334155';
      rr(ctx, -11, -34, 22, 34, 6);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      if (!shot) drawBubble(LAUNCH_X, LAUNCH_Y, curCol, R);

      // Swap slot
      ctx.save();
      ctx.strokeStyle = 'rgba(148,163,184,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(LAUNCH_X - 78, LAUNCH_Y, R - 1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      drawBubble(LAUNCH_X - 78, LAUNCH_Y, nextCol, R - 4);
      plainText(ctx, 'SWAP', LAUNCH_X - 78, LAUNCH_Y + 23, 9, '#94a3b8', 'center', 700);

      P.draw(ctx);
      for (const fl of floats) {
        glowText(ctx, fl.txt, fl.x, fl.y, 15, fl.col, 10);
      }

      plainText(ctx, CREDIT, W - 12, H - 10, 10, 'rgba(148,163,184,0.5)', 'right', 500);

      if (paused || mode !== 'play') {
        overlayPanel(ctx, W / 2 - 190, H / 2 - 78, 380, 156);
        if (paused) {
          glowText(ctx, 'PAUSED', W / 2, H / 2 - 18, 28, '#38bdf8');
          plainText(ctx, 'Press P or Pause button to resume', W / 2, H / 2 + 22, 14, '#cbd5e1');
        } else if (mode === 'clear') {
          glowText(ctx, `STAGE ${level} CLEARED!`, W / 2, H / 2 - 26, 26, '#10b981');
          plainText(ctx, `Stage Bonus +${500 * level} · Total ${score}`, W / 2, H / 2 + 8, 15, '#fde047');
          plainText(ctx, 'Click / Tap or Space for Next Stage', W / 2, H / 2 + 40, 13, '#cbd5e1');
        } else {
          glowText(ctx, 'GAME OVER', W / 2, H / 2 - 26, 28, '#f43f5e');
          plainText(ctx, `Final Score: ${score} · Best: ${best}`, W / 2, H / 2 + 8, 15, '#fde047');
          plainText(ctx, 'Click / Tap or Restart to play again', W / 2, H / 2 + 40, 13, '#cbd5e1');
        }
      }
    });

    return {
      restart() { paused = false; buildLevel(1, true); },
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
        if (action === 'jump' && down) fire();
      }
    };
  }
};

export default engine;
