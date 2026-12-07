import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Meteor Miner — original GameVerse Studio mining clicker-arcade.
   Crack meteors with timed clicks, collect ore, avoid unstable cores.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Meteor = {
  x: number; y: number; r: number; hp: number; maxHp: number;
  kind: 'ore' | 'bomb'; alive: boolean; vx: number; vy: number; flash: number;
};

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let meteors: Meteor[] = [];
    let score = 0, best = bestScore.get('meteor-miner');
    let ore = 0, combo = 0, comboT = 0, lives = 3;
    let spawnT = 0.8, wave = 1, cracks = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 60 + (i % 4) * 40;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 160) particles.splice(0, particles.length - 160);
    };

    const spawn = () => {
      const r = 28 + Math.random() * 26;
      const isBomb = Math.random() < 0.16;
      const hp = isBomb ? 1 : 2 + ((Math.random() * (1 + Math.floor(wave / 2))) | 0);
      meteors.push({
        x: 60 + Math.random() * (W - 120),
        y: -r - 10,
        r,
        hp,
        maxHp: hp,
        kind: isBomb ? 'bomb' : 'ore',
        alive: true,
        vx: (Math.random() - 0.5) * 40,
        vy: 50 + Math.random() * 50 + wave * 8,
        flash: 0
      });
    };

    const reset = () => {
      meteors = [];
      score = 0; ore = 0; combo = 0; comboT = 0; lives = 3;
      spawnT = 0.6; wave = 1; cracks = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0;
      particles = []; floats = [];
      hooks.onScore(0);
    };

    const endRun = () => {
      ended = true;
      score += ore * 5;
      audio.chord([330, 262, 196], 0.2, 'sawtooth', 0.05);
      if (score > best) { best = score; bestScore.submit('meteor-miner', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const crack = (m: Meteor) => {
      if (!m.alive) return;
      if (m.kind === 'bomb') {
        m.alive = false;
        lives--;
        combo = 0;
        shake = 12;
        burst(m.x, m.y, '#f43f5e', 28);
        audio.chord([200, 140, 90], 0.18, 'sawtooth', 0.055);
        floats.push({ x: m.x, y: m.y, text: 'BOOM', life: 0.8, col: '#f43f5e' });
        hooks.onScore(score);
        if (lives <= 0) endRun();
        return;
      }
      m.hp--;
      m.flash = 0.12;
      cracks++;
      if (m.hp <= 0) {
        m.alive = false;
        combo++;
        comboT = 2;
        const pts = 20 + Math.min(60, combo * 8) + m.maxHp * 5;
        score += pts;
        ore += m.maxHp;
        burst(m.x, m.y, '#fde047', 20);
        audio.beep(620 + Math.min(combo, 12) * 30, 0.07, 'triangle', 0.05, 900);
        floats.push({ x: m.x, y: m.y, text: `+${pts}`, life: 0.7, col: '#fde047' });
        hooks.onScore(score);
      } else {
        audio.beep(360, 0.04, 'square', 0.035);
        burst(m.x, m.y, '#94a3b8', 6);
        hooks.onScore(score);
      }
    };

    const onPointer = (e: PointerEvent) => {
      if (e.type !== 'pointerdown') return;
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const py = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      // hit topmost meteor containing point
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        if (!m.alive) continue;
        if (Math.hypot(px - m.x, py - m.y) <= m.r + 6) {
          crack(m);
          return;
        }
      }
      // miss
      combo = 0;
      audio.beep(200, 0.05, 'sine', 0.025);
    };
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === ' ' || e.key === 'Enter') {
        // crack nearest ore (skip bombs)
        const target = meteors.filter((m) => m.alive && m.kind === 'ore')
          .sort((a, b) => b.y - a.y)[0];
        if (target) crack(target);
        e.preventDefault?.();
      }
    };
    canvas.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        wave = 1 + Math.floor(elapsed / 15);
        shake = Math.max(0, shake - dt * 16);
        if (comboT > 0) { comboT -= dt; if (comboT <= 0) combo = 0; }

        spawnT -= dt;
        if (spawnT <= 0) {
          spawn();
          if (wave > 2 && Math.random() < 0.3) spawn();
          spawnT = Math.max(0.4, 1.2 - elapsed * 0.01);
        }

        for (const m of meteors) {
          if (!m.alive) continue;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          if (m.flash > 0) m.flash -= dt;
          if (m.x < m.r || m.x > W - m.r) m.vx *= -1;
          if (m.y > H + m.r) {
            m.alive = false;
            if (m.kind === 'ore') {
              // missed ore — small penalty
              combo = 0;
            }
          }
        }
        meteors = meteors.filter((m) => m.alive);

        score += Math.floor(dt * 3);
        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 40 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.7);
        bg.addColorStop(0, '#120a08');
        bg.addColorStop(1, '#03060f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(226,232,240,.4)';
        for (let i = 0; i < 50; i++) ctx.fillRect((i * 131) % W, (i * 67) % H, 1.5, 1.5);

        for (const m of meteors) {
          if (!m.alive) continue;
          const col = m.kind === 'bomb' ? '#475569' : '#a16207';
          const g = ctx.createRadialGradient(m.x - m.r * 0.3, m.y - m.r * 0.3, 4, m.x, m.y, m.r);
          if (m.kind === 'bomb') {
            g.addColorStop(0, '#94a3b8');
            g.addColorStop(1, '#334155');
          } else {
            g.addColorStop(0, '#fbbf24');
            g.addColorStop(1, '#92400e');
          }
          ctx.fillStyle = g;
          ctx.shadowColor = m.flash > 0 ? '#fff' : m.kind === 'bomb' ? '#f43f5e' : '#f59e0b';
          ctx.shadowBlur = m.flash > 0 ? 24 : 12;
          ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
          // cracks
          if (m.kind === 'ore' && m.hp < m.maxHp) {
            ctx.strokeStyle = 'rgba(15,23,42,.7)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(m.x - m.r * 0.5, m.y - m.r * 0.4);
            ctx.lineTo(m.x, m.y);
            ctx.lineTo(m.x + m.r * 0.3, m.y + m.r * 0.5);
            ctx.stroke();
          }
          if (m.kind === 'bomb') {
            ctx.fillStyle = '#f43f5e';
            ctx.font = 'bold 18px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('!', m.x, m.y + 1);
          } else {
            // hp pips
            for (let i = 0; i < m.maxHp; i++) {
              ctx.fillStyle = i < m.hp ? '#fde047' : 'rgba(148,163,184,.4)';
              ctx.beginPath();
              ctx.arc(m.x - (m.maxHp - 1) * 5 + i * 10, m.y - m.r - 8, 3.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.8);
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
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`WAVE ${wave} · ORE ${ore}`, W / 2, 32);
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
        ctx.fillStyle = '#03060f';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Ore: ${ore} Lives: ${lives}`, 20, 30);
        ctx.fillStyle = '#a16207';
        for (const m of meteors) { ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill(); }
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('METEOR MINER', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Click meteors to crack them · avoid ! bombs · chain for combo', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Mine Collapsed — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${ore} ore mined · Space / Restart` : 'Press P or Pause to resume', W / 2, H / 2 + 26);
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
        if (down && action === 'jump') {
          if (!started) started = true;
          else {
            const target = meteors.filter((m) => m.alive && m.kind === 'ore').sort((a, b) => b.y - a.y)[0];
            if (target) crack(target);
          }
        }
      }
    };
  }
};
export default engine;
