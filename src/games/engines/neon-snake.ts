import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Neon Snake — original GameVerse Studio arcade game.
   Grid snake with golden food, timed combos, rock obstacles and an energy dash.
   Defensive canvas/fx checks preserve headless unit-test compatibility. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

const CELL = 25;
const COLS = 32; // 32 * 25 = 800
const ROWS = 18; // 18 * 25 = 450

type Pt = { x: number; y: number };
type Food = { x: number; y: number; gold: boolean; life: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let snake: Pt[] = [];
    let dir: Pt = { x: 1, y: 0 };
    const turnQueue: Pt[] = [];
    let food: Food = { x: 20, y: 9, gold: false, life: 0 };
    const rocks = new Set<string>();
    let score = 0, best = bestScore.get('neon-snake');
    let combo = 1, comboTimer = 0, moveTimer = 0, elapsed = 0;
    let energy = 100, dashTime = 0, shake = 0, foodsEaten = 0;
    let paused = false, ended = false;
    let sparks: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    const keyOf = (p: Pt) => `${p.x},${p.y}`;

    const burst = (bx: number, by: number, col: string, count: number) => {
      if (!rich) return;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + (i % 3) * 0.25;
        const sp = 60 + (i % 4) * 40;
        sparks.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (sparks.length > 160) sparks.splice(0, sparks.length - 160);
    };

    const placeFood = () => {
      const taken = new Set(snake.map(keyOf));
      for (const r of rocks) taken.add(r);
      let p: Pt;
      let guard = 0;
      do {
        p = { x: (Math.random() * COLS) | 0, y: (Math.random() * ROWS) | 0 };
        guard++;
      } while (taken.has(keyOf(p)) && guard < 400);
      const gold = Math.random() < 0.18;
      food = { x: p.x, y: p.y, gold, life: gold ? 5.5 : 0 };
    };

    const addRocks = () => {
      const taken = new Set(snake.map(keyOf));
      taken.add(keyOf(food));
      for (let i = 0; i < 2; i++) {
        let guard = 0;
        for (;;) {
          const p = { x: 2 + ((Math.random() * (COLS - 4)) | 0), y: 2 + ((Math.random() * (ROWS - 4)) | 0) };
          if (!taken.has(keyOf(p)) && !(Math.abs(p.x - snake[0].x) + Math.abs(p.y - snake[0].y) < 5)) {
            rocks.add(keyOf(p));
            taken.add(keyOf(p));
            break;
          }
          if (++guard > 300) break;
        }
      }
    };

    const reset = () => {
      snake = [{ x: 8, y: 9 }, { x: 7, y: 9 }, { x: 6, y: 9 }];
      dir = { x: 1, y: 0 };
      turnQueue.length = 0;
      rocks.clear();
      score = 0; combo = 1; comboTimer = 0; moveTimer = 0; elapsed = 0;
      energy = 100; dashTime = 0; shake = 0; foodsEaten = 0;
      paused = false; ended = false;
      sparks = [];
      placeFood();
      hooks.onScore(0);
    };

    const turnTo = (nx: number, ny: number) => {
      const last = turnQueue.length ? turnQueue[turnQueue.length - 1] : dir;
      if (nx === -last.x && ny === -last.y) return; // no instant reverse
      if (nx === last.x && ny === last.y) return;
      if (turnQueue.length < 2) turnQueue.push({ x: nx, y: ny });
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      if (!down) return;
      const k = e.key;
      if (['ArrowLeft', 'a', 'A'].includes(k)) turnTo(-1, 0);
      else if (['ArrowRight', 'd', 'D'].includes(k)) turnTo(1, 0);
      else if (['ArrowUp', 'w', 'W'].includes(k)) turnTo(0, -1);
      else if (['ArrowDown', 's', 'S'].includes(k)) turnTo(0, 1);
      else if (k === ' ') tryDash();
      else if (k === 'p' || k === 'P') paused = !paused;
      else if (ended && (k === 'Enter')) reset();
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(k)) e.preventDefault?.();
    };

    const tryDash = () => {
      if (paused || ended || energy < 30 || dashTime > 0) return;
      energy -= 30;
      dashTime = 1.1;
      audio.beep(300, 0.16, 'sawtooth', 0.05, 760);
      burst(snake[0].x * CELL + CELL / 2, snake[0].y * CELL + CELL / 2, '#22d3ee', 14);
    };

    const pointer = (e: PointerEvent) => {
      audio.unlock();
      if (e.type === 'pointerdown' && ended) { reset(); return; }
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || W);
      const py = ((e.clientY - rect.top) * H) / (rect.height || H);
      const head = snake[0];
      const dx = px - (head.x * CELL + CELL / 2);
      const dy = py - (head.y * CELL + CELL / 2);
      if (Math.abs(dx) > Math.abs(dy)) turnTo(dx > 0 ? 1 : -1, 0);
      else turnTo(0, dy > 0 ? 1 : -1);
    };

    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', pointer);
    canvas.addEventListener('pointermove', pointer);

    const moveInterval = () => Math.max(0.065, 0.15 - score / 6000) * (dashTime > 0 ? 0.55 : 1);

    const loop = rafLoop((dt) => {
      if (!paused && !ended) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 18);
        comboTimer -= dt;
        if (comboTimer <= 0 && combo > 1) combo = 1;
        if (dashTime > 0) dashTime -= dt;
        energy = Math.min(100, energy + dt * 9);
        if (food.gold) {
          food.life -= dt;
          if (food.life <= 0) placeFood();
        }
        moveTimer += dt;
        const interval = moveInterval();
        while (moveTimer >= interval) {
          moveTimer -= interval;
          if (turnQueue.length) dir = turnQueue.shift()!;
          const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
          const hitWall = head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS;
          const hitSelf = snake.some((s, i) => i < snake.length - 1 && s.x === head.x && s.y === head.y);
          const hitRock = rocks.has(keyOf(head));
          if (hitWall || hitSelf || hitRock) {
            ended = true;
            shake = 10;
            audio.chord([320, 240, 160], 0.2, 'sawtooth', 0.05);
            burst(snake[0].x * CELL + CELL / 2, snake[0].y * CELL + CELL / 2, '#f43f5e', 24);
            if (score > best) { best = score; bestScore.submit('neon-snake', score); }
            hooks.onEnd(score);
            break;
          }
          snake.unshift(head);
          if (head.x === food.x && head.y === food.y) {
            foodsEaten++;
            combo = comboTimer > 0 ? Math.min(combo + 1, 9) : 1;
            comboTimer = 3.2;
            const base = food.gold ? 50 : 10;
            const pts = Math.round(base * combo * (1 + foodsEaten * 0.02));
            score += pts;
            energy = Math.min(100, energy + 14);
            if (score > best) { best = score; bestScore.submit('neon-snake', score); }
            audio.beep(food.gold ? 880 : 540 + combo * 30, 0.09, 'triangle', 0.05, food.gold ? 1320 : 0);
            burst(head.x * CELL + CELL / 2, head.y * CELL + CELL / 2, food.gold ? '#fde047' : '#22d3ee', 12);
            hooks.onScore(score);
            if (foodsEaten % 6 === 0) addRocks();
            placeFood();
          } else {
            snake.pop();
          }
        }
        for (const sp of sparks) { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 160 * dt; sp.life -= dt; }
        sparks = sparks.filter((sp) => sp.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 51) * shake * 0.5);
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, '#050816');
        g.addColorStop(1, '#101a3d');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        // subtle grid
        ctx.strokeStyle = 'rgba(56,189,248,.07)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x <= COLS; x++) { ctx.moveTo(x * CELL, 0); ctx.lineTo(x * CELL, H); }
        for (let y = 0; y <= ROWS; y++) { ctx.moveTo(0, y * CELL); ctx.lineTo(W, y * CELL); }
        ctx.stroke();

        // rocks
        for (const r of rocks) {
          const [rx, ry] = r.split(',').map(Number);
          const cx = rx * CELL + CELL / 2, cy = ry * CELL + CELL / 2;
          ctx.fillStyle = '#334155';
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3 - Math.PI / 6;
            const px = cx + Math.cos(a) * 11;
            const py = cy + Math.sin(a) * 11;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // food
        const fcx = food.x * CELL + CELL / 2, fcy = food.y * CELL + CELL / 2;
        const pulse = 1 + Math.sin(elapsed * 6) * 0.12;
        ctx.shadowColor = food.gold ? '#fde047' : '#22d3ee';
        ctx.shadowBlur = food.gold ? 22 : 14;
        ctx.fillStyle = food.gold ? '#fde047' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(fcx, fcy, (food.gold ? 9 : 7) * pulse, 0, Math.PI * 2);
        ctx.fill();
        if (food.gold) {
          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 11px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('★', fcx, fcy + 0.5);
        }
        ctx.shadowBlur = 0;

        // snake
        for (let i = snake.length - 1; i >= 0; i--) {
          const s = snake[i];
          const t = 1 - i / Math.max(snake.length, 1);
          const isHead = i === 0;
          ctx.shadowColor = isHead ? '#22d3ee' : '#a855f7';
          ctx.shadowBlur = isHead ? 16 : 8;
          ctx.fillStyle = isHead ? '#67e8f9' : `rgba(168,85,247,${0.45 + t * 0.55})`;
          const pad = isHead ? 2 : 3;
          ctx.beginPath();
          const rx = s.x * CELL + pad, ry = s.y * CELL + pad, rw = CELL - pad * 2;
          const rr = 7;
          ctx.moveTo(rx + rr, ry);
          ctx.arcTo(rx + rw, ry, rx + rw, ry + rw, rr);
          ctx.arcTo(rx + rw, ry + rw, rx, ry + rw, rr);
          ctx.arcTo(rx, ry + rw, rx, ry, rr);
          ctx.arcTo(rx, ry, rx + rw, ry, rr);
          ctx.closePath();
          ctx.fill();
          if (isHead) {
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#041018';
            const ex = s.x * CELL + CELL / 2 + dir.x * 5;
            const ey = s.y * CELL + CELL / 2 + dir.y * 5;
            const nx = -dir.y, ny = dir.x;
            ctx.beginPath(); ctx.arc(ex + nx * 4, ey + ny * 4, 2.4, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(ex - nx * 4, ey - ny * 4, 2.4, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.shadowBlur = 0;

        for (const sp of sparks) {
          ctx.globalAlpha = Math.max(0, sp.life / 0.4);
          ctx.fillStyle = sp.col;
          ctx.beginPath(); ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        // HUD
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 16, 26);
        if (combo > 1) {
          ctx.fillStyle = '#fde047';
          ctx.fillText(`x${combo}`, 150, 26);
        }
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText(`BEST ${best}`, W / 2, 24);
        // dash bar
        ctx.fillStyle = 'rgba(148,163,184,.25)';
        ctx.fillRect(16, H - 24, 130, 8);
        ctx.fillStyle = dashTime > 0 ? '#22d3ee' : energy >= 30 ? '#a855f7' : '#475569';
        ctx.fillRect(16, H - 24, 130 * (dashTime > 0 ? dashTime / 1.1 : energy / 100), 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 10px system-ui, sans-serif';
        ctx.fillText('DASH [SPACE]', 81, H - 30);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#080e24';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '20px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score}  Len: ${snake.length}`, 20, 30);
        ctx.fillStyle = '#38bdf8';
        for (const s of snake) ctx.fillRect(s.x * CELL + 2, s.y * CELL + 2, CELL - 4, CELL - 4);
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, 7, 0, Math.PI * 2); ctx.fill();
      }

      if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(ended ? `Game Over — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Tap or press Enter / Restart to play again' : 'Press P or Pause to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', key);
        window.removeEventListener('keyup', key);
        canvas.removeEventListener('pointerdown', pointer);
        canvas.removeEventListener('pointermove', pointer);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (action === 'left') turnTo(-dir.y, dir.x);   // turn CCW
        else if (action === 'right') turnTo(dir.y, -dir.x); // turn CW
        else if (action === 'jump') tryDash();
      }
    };
  }
};
export default engine;
