import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Mole Mayhem — original GameVerse Studio whack arcade.
   3x3 neon burrows, golden moles, combo streaks, bomb penalties, rising pace.
   Defensive canvas/fx checks preserve headless unit-test compatibility. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Mole = { state: 'up' | 'hit' | 'gone'; kind: 'normal' | 'gold' | 'bomb'; t: number; rise: number };

const COLS = 3, ROWS = 3;
const CELL = 110;
const OX = (W - COLS * CELL) / 2;
const OY = 96;

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let moles: Mole[] = Array.from({ length: 9 }, () => ({ state: 'gone', kind: 'normal', t: 0, rise: 0 }));
    let score = 0, best = bestScore.get('mole-mayhem');
    let combo = 0, misses = 0, elapsed = 0, wave = 1, spawned = 0;
    let paused = false, ended = false, started = false;
    let spawnTimer = 0.5, shake = 0;
    let sparks: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const MAX_MISSES = 8;

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 55 + (i % 4) * 30;
        sparks.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35, col });
      }
      if (sparks.length > 140) sparks.splice(0, sparks.length - 140);
    };

    const holeCenter = (i: number) => {
      const c = i % COLS, r = (i / COLS) | 0;
      return { x: OX + c * CELL + CELL / 2, y: OY + r * CELL + CELL / 2 };
    };

    const reset = () => {
      moles = Array.from({ length: 9 }, () => ({ state: 'gone', kind: 'normal', t: 0, rise: 0 }));
      score = 0; combo = 0; misses = 0; elapsed = 0; wave = 1; spawned = 0;
      paused = false; ended = false; started = false;
      spawnTimer = 0.6; shake = 0;
      sparks = []; floats = [];
      hooks.onScore(0);
    };

    const endGame = (reason: string) => {
      ended = true;
      audio.chord([330, 262, 196], 0.22, 'sawtooth', 0.05);
      if (score > best) { best = score; bestScore.submit('mole-mayhem', score); }
      (endGame as unknown as { reason?: string }).reason = reason;
      hooks.onEnd(score);
    };

    const whack = (i: number) => {
      if (!started || paused || ended) return;
      audio.unlock();
      const m = moles[i];
      const { x, y } = holeCenter(i);
      if (m.state !== 'up') {
        combo = 0;
        misses++;
        audio.beep(160, 0.08, 'square', 0.035);
        if (misses >= MAX_MISSES) endGame('misses');
        return;
      }
      m.state = 'hit';
      m.t = 0.18;
      if (m.kind === 'bomb') {
        combo = 0;
        score = Math.max(0, score - 40);
        shake = 8;
        audio.beep(120, 0.18, 'sawtooth', 0.05, 60);
        burst(x, y, '#f43f5e', 16);
        floats.push({ x, y: y - 20, text: '-40', life: 0.7, col: '#f43f5e' });
      } else {
        combo++;
        const base = m.kind === 'gold' ? 30 : 10;
        const pts = base + Math.min(40, combo * 3);
        score += pts;
        audio.beep(560 + Math.min(combo, 14) * 28, 0.06, 'triangle', 0.045, 820);
        burst(x, y, m.kind === 'gold' ? '#fde047' : '#22d3ee', 12);
        floats.push({ x, y: y - 20, text: `+${pts}`, life: 0.7, col: m.kind === 'gold' ? '#fde047' : '#22d3ee' });
      }
      hooks.onScore(score);
    };

    const onPointer = (e: PointerEvent) => {
      if (e.type !== 'pointerdown') return;
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || W);
      const py = ((e.clientY - rect.top) * H) / (rect.height || H);
      const c = Math.floor((px - OX) / CELL);
      const r = Math.floor((py - OY) / CELL);
      if (c >= 0 && c < COLS && r >= 0 && r < ROWS) whack(r * COLS + c);
    };
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended && (e.key === ' ' || e.key === 'Enter')) { reset(); return; }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (!started && (e.key === ' ' || e.key === 'Enter')) { started = true; return; }
      // numpad-like keys 1-9
      const n = Number(e.key);
      if (n >= 1 && n <= 9) whack(n - 1);
    };
    canvas.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        wave = 1 + Math.floor(elapsed / 18);

        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          const free = moles.map((m, i) => (m.state === 'gone' ? i : -1)).filter((i) => i >= 0);
          if (free.length) {
            const i = free[(Math.random() * free.length) | 0];
            const r = Math.random();
            const kind: Mole['kind'] = r < 0.12 ? 'gold' : r < 0.24 ? 'bomb' : 'normal';
            moles[i] = { state: 'up', kind, t: 0, rise: 0 };
            spawned++;
          }
          spawnTimer = Math.max(0.35, 0.95 - elapsed * 0.012) * (0.7 + Math.random() * 0.6);
        }

        for (let i = 0; i < 9; i++) {
          const m = moles[i];
          if (m.state === 'up') {
            m.t += dt;
            m.rise = Math.min(1, m.rise + dt * 6);
            const limit = Math.max(0.55, 1.15 - elapsed * 0.01) / (m.kind === 'gold' ? 0.7 : 1);
            if (m.t > limit) {
              m.state = 'gone';
              m.rise = 0;
              if (m.kind !== 'bomb') {
                combo = 0;
                misses++;
                audio.beep(200, 0.06, 'sine', 0.03);
                if (misses >= MAX_MISSES) endGame('misses');
              }
            }
          } else if (m.state === 'hit') {
            m.t -= dt;
            if (m.t <= 0) { m.state = 'gone'; m.rise = 0; }
          }
        }
        for (const sp of sparks) { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 200 * dt; sp.life -= dt; }
        sparks = sparks.filter((sp) => sp.life > 0);
        for (const f of floats) { f.y -= 40 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 52) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#050816');
        bg.addColorStop(1, '#12203f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (let i = 0; i < 9; i++) {
          const c = i % COLS, r = (i / COLS) | 0;
          const cx = OX + c * CELL + CELL / 2;
          const cy = OY + r * CELL + CELL / 2;
          // hole
          ctx.fillStyle = '#0b1224';
          ctx.beginPath();
          ctx.ellipse(cx, cy + 18, CELL * 0.38, CELL * 0.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(34,211,238,.35)';
          ctx.lineWidth = 2;
          ctx.stroke();

          const m = moles[i];
          if (m.state !== 'gone') {
            const rise = m.state === 'hit' ? Math.max(0, m.rise - (0.18 - m.t) * 4) : m.rise;
            const my = cy + 18 - rise * 46;
            const col = m.kind === 'gold' ? '#fde047' : m.kind === 'bomb' ? '#f43f5e' : '#a855f7';
            ctx.save();
            ctx.beginPath();
            ctx.rect(cx - CELL / 2, cy - CELL / 2, CELL, CELL + 30);
            ctx.clip();
            ctx.fillStyle = col;
            ctx.shadowColor = col;
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.arc(cx, my, 26, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            // face
            ctx.fillStyle = '#0f172a';
            ctx.beginPath(); ctx.arc(cx - 8, my - 5, 4, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(cx + 8, my - 5, 4, 0, Math.PI * 2); ctx.fill();
            if (m.kind === 'bomb') {
              ctx.strokeStyle = '#fde047';
              ctx.lineWidth = 3;
              ctx.beginPath(); ctx.moveTo(cx, my - 26); ctx.lineTo(cx + 8, my - 38); ctx.stroke();
              ctx.fillStyle = '#fde047';
              ctx.beginPath(); ctx.arc(cx + 10, my - 40, 4, 0, Math.PI * 2); ctx.fill();
              ctx.font = 'bold 16px system-ui, sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillStyle = '#0f172a';
              ctx.fillText('✕', cx, my + 8);
            } else {
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 2;
              ctx.beginPath(); ctx.arc(cx, my + 6, 8, 0.15, Math.PI - 0.15); ctx.stroke();
            }
            ctx.restore();
          }
        }

        for (const sp of sparks) {
          ctx.globalAlpha = Math.max(0, sp.life / 0.35);
          ctx.fillStyle = sp.col;
          ctx.beginPath(); ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.7);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 18px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(f.text, f.x, f.y);
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 20, 34);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 14px system-ui, sans-serif';
        ctx.fillText(`WAVE ${wave}`, W / 2, 34);
        ctx.textAlign = 'right';
        ctx.fillStyle = misses >= MAX_MISSES - 3 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText(`✕ ${misses}/${MAX_MISSES}`, W - 20, 34);
        if (combo > 1) {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#fde047';
          ctx.font = '700 15px system-ui, sans-serif';
          ctx.fillText(`COMBO x${combo}`, 20, 56);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 12);
        ctx.restore();
      } else {
        ctx.fillStyle = '#080e24';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score}  Miss: ${misses}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('MOLE MAYHEM', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Tap a burrow (or keys 1-9) · gold = big points · bombs hurt!', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Game Over — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Tap or press Space / Restart to play again' : 'Press P or Pause to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        canvas.removeEventListener('pointerdown', onPointer);
        window.removeEventListener('keydown', key);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (action === 'jump') whack(4);
      }
    };
  }
};
export default engine;
