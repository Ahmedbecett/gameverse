import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Ice Break — original GameVerse Studio physics puzzle.
   Aim and shatter ice blocks with limited shards; chain collapses for combos.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Block = { x: number; y: number; hp: number; maxHp: number; alive: boolean; col: string };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let blocks: Block[] = [];
    let shards = 8, score = 0, best = bestScore.get('ice-break');
    let combo = 0, level = 1, shotsTaken = 0;
    let aimX = W / 2, aimY = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const ORIGIN = { x: W / 2, y: H - 56 };
    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 70 + (i % 4) * 40;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5, col });
      }
      if (particles.length > 160) particles.splice(0, particles.length - 160);
    };

    const buildLevel = (lv: number) => {
      blocks = [];
      const cols = 7, rows = Math.min(6, 3 + lv);
      const bw = 70, bh = 34;
      const ox = (W - cols * bw) / 2 + bw / 2;
      const oy = 90;
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          const hp = r < Math.floor(lv / 2) + 1 ? 2 : 1;
          blocks.push({
            x: ox + c * bw,
            y: oy + r * bh,
            hp,
            maxHp: hp,
            alive: true,
            col: hp > 1 ? '#818cf8' : '#22d3ee'
          });
        }
      aimX = W / 2;
      aimY = 0;
    };

    const reset = () => {
      shards = 8; score = 0; combo = 0; level = 1; shotsTaken = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0;
      particles = []; floats = [];
      buildLevel(1);
      hooks.onScore(0);
    };

    const endRun = (win: boolean) => {
      ended = true;
      if (win) {
        const bonus = shards * 80 + level * 100;
        score += bonus;
        audio.chord([523, 659, 784, 1047], 0.16, 'triangle', 0.05);
      } else {
        audio.chord([330, 262, 196], 0.2, 'sawtooth', 0.05);
      }
      if (score > best) { best = score; bestScore.submit('ice-break', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const fire = () => {
      if (!started || paused || ended || shards <= 0) return;
      audio.unlock();
      const dx = aimX - ORIGIN.x;
      const dy = aimY - ORIGIN.y;
      const len = Math.hypot(dx, dy) || 1;
      const vx = dx / len;
      const vy = dy / len;
      shards--;
      shotsTaken++;
      combo = 0;
      audio.beep(520, 0.08, 'triangle', 0.05, 780);

      // simulate shard path
      let sx = ORIGIN.x, sy = ORIGIN.y;
      const step = 6;
      let hits = 0;
      for (let i = 0; i < 200; i++) {
        sx += vx * step;
        sy += vy * step;
        if (sy < 0 || sx < 0 || sx > W) break;
        for (const b of blocks) {
          if (!b.alive) continue;
          if (Math.abs(sx - b.x) < 34 && Math.abs(sy - b.y) < 17) {
            b.hp--;
            hits++;
            combo++;
            if (b.hp <= 0) {
              b.alive = false;
              const pts = 20 * combo;
              score += pts;
              floats.push({ x: b.x, y: b.y, text: `+${pts}`, life: 0.7, col: '#fde047' });
              burst(b.x, b.y, b.col, 16);
              audio.beep(700 + Math.min(combo, 10) * 40, 0.07, 'sine', 0.045, 1000);
            } else {
              score += 5 * combo;
              b.col = '#38bdf8';
              burst(b.x, b.y, '#e0f2fe', 8);
              audio.beep(400, 0.05, 'square', 0.035);
            }
            hooks.onScore(score);
            // bounce off block
            const n = Math.abs(vx) > Math.abs(vy) ? { x: -vx, y: vy } : { vx: vx, y: -vy };
            if ('x' in n && 'vx' in n) { /* shouldn't happen */ }
            // simple reflect based on penetration
            if (Math.abs(sx - b.x) / 34 > Math.abs(sy - b.y) / 17) {
              sx += -vx * step * 2;
              // flip horizontal
              (vx as number);
            }
            break;
          }
        }
        if (hits > 0 && i > 5) {
          // after first hit continue briefly then stop at walls
        }
      }
      // simpler: radial damage on nearest block in aim direction
      void hits;

      // actual damage pass: find first block along ray
      let hx = ORIGIN.x, hy = ORIGIN.y;
      const dmg = 1;
      for (let i = 0; i < 240; i++) {
        hx += vx * 5;
        hy += vy * 5;
        if (hy < 20 || hx < 10 || hx > W - 10) break;
        const b = blocks.find((bl) => bl.alive && Math.abs(hx - bl.x) < 34 && Math.abs(hy - bl.y) < 17);
        if (b) {
          // damage this and neighbors lightly
          b.hp -= dmg;
          const chain = blocks.filter((bl) => bl.alive && Math.abs(bl.x - b.x) < 75 && Math.abs(bl.y - b.y) < 36);
          if (combo > 1) { /* combo from earlier */ }
          if (b.hp <= 0) {
            b.alive = false;
            score += 25 * Math.max(1, chain.length);
            burst(b.x, b.y, b.col, 18);
            audio.beep(760, 0.08, 'sine', 0.05, 1100);
            floats.push({ x: b.x, y: b.y, text: `+${25 * Math.max(1, chain.length)}`, life: 0.7, col: '#fde047' });
          } else {
            b.hp -= 0; // single
            b.col = '#38bdf8';
            burst(hx, hy, '#e0f2fe', 8);
            audio.beep(420, 0.05, 'square', 0.035);
          }
          // splash to adjacent
          for (const bl of blocks) {
            if (!bl.alive || bl === b) continue;
            if (Math.abs(bl.x - b.x) < 72 && Math.abs(bl.y - b.y) < 36) {
              bl.hp -= 0.5;
              if (bl.hp <= 0) {
                bl.alive = false;
                score += 20;
                burst(bl.x, bl.y, bl.col, 12);
                audio.beep(640, 0.06, 'triangle', 0.04);
              }
            }
          }
          hooks.onScore(score);
          break;
        }
      }

      shake = 5;
      if (blocks.every((b) => !b.alive)) {
        level++;
        if (level > 5) endRun(true);
        else {
          shards = Math.min(12, shards + 3);
          buildLevel(level);
          audio.chord([440, 554, 659], 0.1, 'triangle', 0.045);
          floats.push({ x: W / 2, y: H / 2, text: `LEVEL ${level}`, life: 1.2, col: '#22d3ee' });
        }
      } else if (shards <= 0) {
        endRun(false);
      }
    };

    const onPointer = (e: PointerEvent) => {
      if (e.type !== 'pointerdown') {
        const rect = canvas.getBoundingClientRect();
        aimX = ((e.clientX - rect.left) * W) / (rect.width || W);
        aimY = ((e.clientY - rect.top) * H) / (rect.height || H);
        return;
      }
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      aimX = ((e.clientX - rect.left) * W) / (rect.width || W);
      aimY = ((e.clientY - rect.top) * H) / (rect.height || H);
      fire();
    };
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === ' ' || e.key === 'Enter') {
        aimX = W / 2 + (Math.random() - 0.5) * 200;
        aimY = 80;
        fire();
        e.preventDefault?.();
      }
      if (e.key === 'ArrowLeft') aimX = Math.max(40, aimX - 30);
      if (e.key === 'ArrowRight') aimX = Math.min(W - 40, aimX + 30);
    };
    canvas.addEventListener('pointermove', onPointer);
    canvas.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 280 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 36 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#04101f');
        bg.addColorStop(1, '#0c1a33');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // launcher base
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(ORIGIN.x - 28, ORIGIN.y - 14, 56, 28, 8) : ctx.rect(ORIGIN.x - 28, ORIGIN.y - 14, 56, 28);
        ctx.fill();

        // aim line
        if (started && !ended) {
          const dx = aimX - ORIGIN.x, dy = aimY - ORIGIN.y;
          const len = Math.hypot(dx, dy) || 1;
          ctx.strokeStyle = 'rgba(34,211,238,.5)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 8]);
          ctx.beginPath();
          ctx.moveTo(ORIGIN.x, ORIGIN.y);
          ctx.lineTo(ORIGIN.x + (dx / len) * 200, ORIGIN.y + (dy / len) * 200);
          ctx.stroke();
          ctx.setLineDash([]);
          // shooter orb
          ctx.fillStyle = '#fde047';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 14;
          ctx.beginPath(); ctx.arc(ORIGIN.x, ORIGIN.y, 12, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
        }

        for (const b of blocks) {
          if (!b.alive) continue;
          const g = ctx.createLinearGradient(b.x - 34, b.y - 16, b.x + 34, b.y + 16);
          g.addColorStop(0, b.col);
          g.addColorStop(1, 'rgba(15,23,42,.85)');
          ctx.fillStyle = g;
          ctx.shadowColor = b.col;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(b.x - 34, b.y - 16, 68, 32, 6) : ctx.rect(b.x - 34, b.y - 16, 68, 32);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = 'rgba(255,255,255,.4)';
          ctx.fillRect(b.x - 30, b.y - 12, 60, 4);
          if (b.maxHp > 1 && b.hp > 1) {
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 12px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(Math.ceil(b.hp)), b.x, b.y + 2);
          }
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.5);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.7);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 18px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(f.text, f.x, f.y);
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText(`LEVEL ${level} / 5`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#fde047';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText(`◆ ${shards}`, W - 18, 32);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#0c1a33';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Shards: ${shards}`, 20, 30);
        ctx.fillStyle = '#22d3ee';
        for (const b of blocks) if (b.alive) ctx.fillRect(b.x - 30, b.y - 14, 60, 28);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('ICE BREAK', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Aim with pointer / ← → · click or Space to fire · 5 levels', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Game Over — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Tap or press Space / Restart to shatter again' : 'Press P or Pause to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        canvas.removeEventListener('pointermove', onPointer);
        canvas.removeEventListener('pointerdown', onPointer);
        window.removeEventListener('keydown', key);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (action === 'jump') { if (!started) started = true; else { aimX = W / 2; aimY = 80; fire(); } }
      }
    };
  }
};
export default engine;
