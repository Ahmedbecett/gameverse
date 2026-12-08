import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Rune Collect — original GameVerse Studio collection arcade.
   Gather glowing runes with a magnetic cursor while avoiding curse orbs.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Orb = { x: number; y: number; vx: number; vy: number; kind: 'rune' | 'curse'; life: number; r: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let cursor = { x: W / 2, y: H / 2 };
    let orbs: Orb[] = [];
    let score = 0, best = bestScore.get('rune-collect');
    let combo = 0, comboT = 0, lives = 3, wave = 1;
    let spawnT = 0.7, elapsed = 0, magnet = 70;
    let paused = false, ended = false, started = false;
    let shake = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const reset = () => {
      cursor = { x: W / 2, y: H / 2 };
      orbs = [];
      score = 0; combo = 0; comboT = 0; lives = 3; wave = 1;
      spawnT = 0.7; elapsed = 0; magnet = 70;
      paused = false; ended = false; started = false; shake = 0;
      particles = []; floats = [];
      hooks.onScore(0);
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 55 + (i % 4) * 35;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 150) particles.splice(0, particles.length - 150);
    };

    const spawn = () => {
      const edge = (Math.random() * 4) | 0;
      let x = 0, y = 0;
      if (edge === 0) { x = -20; y = Math.random() * H; }
      else if (edge === 1) { x = W + 20; y = Math.random() * H; }
      else if (edge === 2) { x = Math.random() * W; y = -20; }
      else { x = Math.random() * W; y = H + 20; }
      const angle = Math.atan2(H / 2 - y, W / 2 - x) + (Math.random() - 0.5) * 1.2;
      const speed = 60 + Math.random() * 50 + wave * 6;
      const isCurse = Math.random() < 0.22 + wave * 0.02;
      orbs.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        kind: isCurse ? 'curse' : 'rune',
        life: 8,
        r: isCurse ? 16 : 13
      });
    };

    const moveCursor = (cx: number, cy: number) => {
      if (ended || paused || !started) return;
      cursor.x = Math.max(10, Math.min(W - 10, cx));
      cursor.y = Math.max(10, Math.min(H - 10, cy));
    };

    const onPointer = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      const rect = canvas.getBoundingClientRect();
      moveCursor(
        ((e.clientX - rect.left) * W) / (rect.width || rect.width),
        ((e.clientY - rect.top) * H) / (rect.height || rect.height)
      );
    };
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      moveCursor(
        ((e.clientX - rect.left) * W) / (rect.width || rect.width),
        ((e.clientY - rect.top) * H) / (rect.height || rect.height)
      );
    };
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      const step = 28;
      if (e.key === 'ArrowLeft' || e.key === 'a') moveCursor(cursor.x - step, cursor.y);
      if (e.key === 'ArrowRight' || e.key === 'd') moveCursor(cursor.x + step, cursor.y);
      if (e.key === 'ArrowUp' || e.key === 'w') moveCursor(cursor.x, cursor.y - step);
      if (e.key === 'ArrowDown' || e.key === 's') moveCursor(cursor.x, cursor.y + step);
    };
    canvas.addEventListener('pointerdown', onPointer);
    canvas.addEventListener('pointermove', onMove);
    window.addEventListener('keydown', key);

    const die = () => {
      lives--;
      combo = 0;
      shake = 10;
      burst(cursor.x, cursor.y, '#f43f5e', 20);
      audio.chord([300, 220, 150], 0.16, 'sawtooth', 0.05);
      if (lives <= 0) {
        ended = true;
        if (score > best) { best = score; bestScore.submit('rune-collect', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
      } else {
        hooks.onScore(score);
      }
    };

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        wave = 1 + Math.floor(elapsed / 18);
        shake = Math.max(0, shake - dt * 16);
        if (comboT > 0) { comboT -= dt; if (comboT <= 0) combo = 0; }
        magnet = 70 + Math.min(50, score * 0.05);

        spawnT -= dt;
        if (spawnT <= 0) {
          spawn();
          if (wave > 3 && Math.random() < 0.3) spawn();
          spawnT = Math.max(0.35, 1.0 - elapsed * 0.008);
        }

        for (const o of orbs) {
          o.x += o.vx * dt;
          o.y += o.vy * dt;
          o.life -= dt;
          // magnet pull for runes
          if (o.kind === 'rune') {
            const dx = cursor.x - o.x, dy = cursor.y - o.y;
            const d = Math.hypot(dx, dy);
            if (d < magnet && d > 1) {
              const pull = (1 - d / magnet) * 260;
              o.vx += (dx / d) * pull * dt;
              o.vy += (dy / d) * pull * dt;
            }
          }
          const dist = Math.hypot(o.x - cursor.x, o.y - cursor.y);
          if (dist < o.r + 14) {
            o.life = 0;
            if (o.kind === 'rune') {
              combo++;
              comboT = 2.5;
              const pts = 15 + Math.min(45, combo * 5);
              score += pts;
              burst(o.x, o.y, '#fde047', 12);
              audio.beep(660 + Math.min(combo, 12) * 40, 0.06, 'triangle', 0.045);
              floats.push({ x: o.x, y: o.y, text: `+${pts}`, life: 0.6, col: '#fde047' });
              hooks.onScore(score);
            } else {
              die();
              if (ended) break;
            }
          }
        }
        orbs = orbs.filter((o) => o.life > 0 && o.x > -60 && o.x < W + 60 && o.y > -60 && o.y < H + 60);
        score += Math.floor(dt * 2);
        hooks.onScore(score);

        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 34 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createRadialGradient(W / 2, H / 2, 30, W / 2, H / 2, W * 0.7);
        bg.addColorStop(0, '#0c0a1e');
        bg.addColorStop(1, '#05030f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // magnet ring
        ctx.strokeStyle = 'rgba(34,211,238,.3)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.arc(cursor.x, cursor.y, magnet, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        for (const o of orbs) {
          if (o.kind === 'rune') {
            ctx.fillStyle = '#fde047';
            ctx.shadowColor = '#facc15';
            ctx.shadowBlur = 16;
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
              const a = -Math.PI / 2 + (i * Math.PI) / 3;
              const px = o.x + Math.cos(a) * o.r;
              const py = o.y + Math.sin(a) * o.r;
              if (i) ctx.lineTo(px, py);
              else ctx.moveTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
            ctx.shadowBlur = 0;
          } else {
            ctx.fillStyle = '#7c3aed';
            ctx.shadowColor = '#a855f7';
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#f43f5e';
            ctx.font = 'bold 14px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('!', o.x, o.y + 1);
          }
        }

        // cursor
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 3;
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(cursor.x, cursor.y, 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cursor.x - 18, cursor.y); ctx.lineTo(cursor.x - 6, cursor.y);
        ctx.moveTo(cursor.x + 6, cursor.y); ctx.lineTo(cursor.x + 18, cursor.y);
        ctx.moveTo(cursor.x, cursor.y - 18); ctx.lineTo(cursor.x, cursor.y - 6);
        ctx.moveTo(cursor.x, cursor.y + 6); ctx.lineTo(cursor.x, cursor.y + 18);
        ctx.stroke();
        ctx.shadowBlur = 0;

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.6);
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
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`WAVE ${wave}`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = lives <= 1 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText('♥'.repeat(Math.max(0, lives)), W - 18, 32);
        if (combo > 1) {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#fde047';
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.fillText(`COMBO x${combo}`, 18, 54);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#05030f';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Lives: ${lives}`, 20, 30);
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(cursor.x, cursor.y, 12, 0, Math.PI * 2); ctx.fill();
        for (const o of orbs) {
          ctx.fillStyle = o.kind === 'rune' ? '#fde047' : '#7c3aed';
          ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2); ctx.fill();
        }
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('RUNE COLLECT', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Move the cursor · magnet pulls gold runes · never touch purple curses', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Cursed — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `Wave ${wave} · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        canvas.removeEventListener('pointerdown', onPointer);
        canvas.removeEventListener('pointermove', onMove);
        window.removeEventListener('keydown', key);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (down && action === 'jump') { if (!started) started = true; else if (ended) reset(); }
      }
    };
  }
};
export default engine;
