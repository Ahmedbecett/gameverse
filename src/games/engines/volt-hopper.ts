import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Volt Hopper — original GameVerse Studio one-button flyer.
   Neon bird vs energy gates, coin arcs, shield orbs and escalating wind.
   Defensive canvas/fx checks preserve headless unit-test compatibility. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Gate = { x: number; gapY: number; gap: number; scored: boolean; coins: { x: number; y: number; got: boolean }[] };
type Pickup = { x: number; y: number; kind: 'shield' | 'magnet' };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let y = H / 2, vy = 0, score = 0, best = bestScore.get('volt-hopper');
    let elapsed = 0, spawnTimer = 0, shake = 0, combo = 0;
    let shields = 0, magnetTime = 0;
    let paused = false, ended = false;
    let gates: Gate[] = [];
    let pickups: Pickup[] = [];
    let sparks: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    const wing = { t: 0 };

    const BIRD_X = 210;
    const GRAV = 1450;
    const FLAP = -470;

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 60 + (i % 4) * 35;
        sparks.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (sparks.length > 160) sparks.splice(0, sparks.length - 160);
    };

    const spawnGate = () => {
      const difficulty = Math.min(1, elapsed / 70);
      const gap = 175 - difficulty * 45;
      const gapY = 90 + Math.random() * (H - 180 - gap);
      const coins: Gate['coins'] = [];
      const coinCount = 2 + ((Math.random() * 3) | 0);
      for (let i = 0; i < coinCount; i++) {
        coins.push({ x: W + 60 + i * 34, y: gapY + gap / 2 + Math.sin(i * 1.4) * (gap / 3), got: false });
      }
      gates.push({ x: W + 40, gapY, gap, scored: false, coins });
      if (Math.random() < 0.22 && pickups.length < 2) {
        pickups.push({ x: W + 140, y: 70 + Math.random() * (H - 140), kind: Math.random() < 0.5 ? 'shield' : 'magnet' });
      }
    };

    const flap = () => {
      if (paused || ended) return;
      audio.unlock();
      vy = FLAP;
      wing.t = 0.18;
      audio.beep(660, 0.06, 'triangle', 0.04, 880);
    };

    const reset = () => {
      y = H / 2; vy = 0; score = 0; elapsed = 0; spawnTimer = 0.6; shake = 0; combo = 0;
      shields = 0; magnetTime = 0;
      paused = false; ended = false;
      gates = []; pickups = []; sparks = [];
      hooks.onScore(0);
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      if (!down) return;
      const k = e.key;
      if (ended) { if (k === ' ' || k === 'Enter') reset(); return; }
      if (k === 'p' || k === 'P') { paused = !paused; return; }
      if (k === ' ' || k === 'ArrowUp' || k === 'w') { flap(); e.preventDefault?.(); }
    };
    const pointer = (e: PointerEvent) => {
      if (e.type === 'pointerdown' && ended) { reset(); return; }
      flap();
    };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', pointer);

    const loop = rafLoop((dt) => {
      if (!paused && !ended) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (wing.t > 0) wing.t -= dt;
        if (magnetTime > 0) magnetTime -= dt;
        const speed = 165 + Math.min(elapsed * 1.5, 130);
        vy += GRAV * dt;
        y += vy * dt;

        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnGate();
          spawnTimer = Math.max(1.05, 1.65 - elapsed * 0.006);
        }
        for (const g of gates) g.x -= speed * dt;
        for (const p of pickups) p.x -= speed * dt;
        gates = gates.filter((g) => g.x > -90);
        pickups = pickups.filter((p) => p.x > -40);

        // coins + pickups
        for (const g of gates) {
          for (const c of g.coins) {
            if (c.got) continue;
            const dx = c.x - BIRD_X, dy = c.y - y;
            const magnet = magnetTime > 0 ? 110 : 34;
            if (dx * dx + dy * dy < magnet * magnet) {
              if (magnetTime > 0) { c.x += (BIRD_X - c.x) * Math.min(1, dt * 8); c.y += (y - c.y) * Math.min(1, dt * 8); }
              else c.got = true;
              if (c.got) {
                combo++;
                score += 5 + Math.min(25, combo);
                audio.beep(760 + Math.min(combo * 20, 300), 0.06, 'sine', 0.04);
                burst(c.x, c.y, '#fde047', 8);
                hooks.onScore(score);
              }
            }
          }
        }
        for (const p of pickups) {
          const dx = p.x - BIRD_X, dy = p.y - y;
          if (dx * dx + dy * dy < 46 * 46) {
            p.x = -999;
            if (p.kind === 'shield') { shields = Math.min(3, shields + 1); audio.beep(520, 0.14, 'sine', 0.05, 1040); }
            else { magnetTime = 6; audio.beep(400, 0.14, 'square', 0.04, 900); }
            burst(BIRD_X, y, p.kind === 'shield' ? '#22d3ee' : '#a855f7', 14);
          }
        }

        // gate scoring + collision
        for (const g of gates) {
          if (!g.scored && g.x + 62 < BIRD_X) {
            g.scored = true;
            combo++;
            const pts = 10 + Math.min(40, combo * 2);
            score += pts;
            audio.beep(500, 0.08, 'triangle', 0.045, 700);
            hooks.onScore(score);
          }
          const inX = BIRD_X + 22 > g.x && BIRD_X - 22 < g.x + 62;
          if (inX) {
            const hitTop = y - 16 < g.gapY;
            const hitBot = y + 16 > g.gapY + g.gap;
            if (hitTop || hitBot) {
              if (shields > 0) {
                shields--;
                shake = 9;
                g.x = -999;
                audio.beep(220, 0.2, 'sawtooth', 0.06, 90);
                burst(BIRD_X, y, '#22d3ee', 18);
                vy = -220;
              } else {
                ended = true;
                shake = 12;
                combo = 0;
                audio.chord([320, 240, 150], 0.24, 'sawtooth', 0.05);
                burst(BIRD_X, y, '#f43f5e', 26);
                if (score > best) { best = score; bestScore.submit('volt-hopper', score); }
                hooks.onEnd(score);
              }
            }
          }
        }
        // ground / ceiling
        if (y > H - 34 || y < 14) {
          if (shields > 0) {
            shields--;
            y = Math.max(30, Math.min(H - 50, y));
            vy = -260;
            shake = 8;
            audio.beep(220, 0.2, 'sawtooth', 0.06, 90);
          } else {
            ended = true;
            shake = 12;
            audio.chord([320, 240, 150], 0.24, 'sawtooth', 0.05);
            burst(BIRD_X, Math.max(20, Math.min(H - 20, y)), '#f43f5e', 26);
            if (score > best) { best = score; bestScore.submit('volt-hopper', score); }
            hooks.onEnd(score);
          }
        }
        for (const sp of sparks) { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 240 * dt; sp.life -= dt; }
        sparks = sparks.filter((sp) => sp.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 58) * shake, Math.cos(elapsed * 47) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#050816');
        bg.addColorStop(0.7, '#0d1538');
        bg.addColorStop(1, '#1b1140');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        // parallax hills
        ctx.fillStyle = 'rgba(56,189,248,.06)';
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 40) ctx.lineTo(x, H - 60 - Math.sin((x + elapsed * 30) * 0.015) * 34);
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();

        for (const g of gates) {
          const grad = ctx.createLinearGradient(g.x, 0, g.x + 62, 0);
          grad.addColorStop(0, '#7c3aed');
          grad.addColorStop(1, '#22d3ee');
          ctx.fillStyle = grad;
          ctx.shadowColor = '#22d3ee';
          ctx.shadowBlur = 14;
          ctx.fillRect(g.x, -10, 62, g.gapY + 10);
          ctx.fillRect(g.x, g.gapY + g.gap, 62, H - g.gapY - g.gap);
          ctx.shadowBlur = 0;
          ctx.fillStyle = 'rgba(255,255,255,.35)';
          ctx.fillRect(g.x, g.gapY - 10, 62, 10);
          ctx.fillRect(g.x, g.gapY + g.gap, 62, 10);
          for (const c of g.coins) {
            if (c.got) continue;
            ctx.fillStyle = '#fde047';
            ctx.shadowColor = '#facc15';
            ctx.shadowBlur = 10;
            ctx.beginPath(); ctx.arc(c.x, c.y, 8, 0, Math.PI * 2); ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#b45309';
            ctx.font = 'bold 10px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('¢', c.x, c.y + 0.5);
          }
        }
        for (const p of pickups) {
          const col = p.kind === 'shield' ? '#22d3ee' : '#a855f7';
          ctx.strokeStyle = col;
          ctx.lineWidth = 3;
          ctx.shadowColor = col;
          ctx.shadowBlur = 14;
          ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = col;
          ctx.font = 'bold 13px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(p.kind === 'shield' ? '◆' : '✦', p.x, p.y);
          ctx.shadowBlur = 0;
        }

        // ground
        const gg = ctx.createLinearGradient(0, H - 34, 0, H);
        gg.addColorStop(0, '#1e293b');
        gg.addColorStop(1, '#0f172a');
        ctx.fillStyle = gg;
        ctx.fillRect(0, H - 34, W, 34);
        ctx.fillStyle = '#22d3ee';
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 12;
        ctx.fillRect(0, H - 34, W, 3);
        ctx.shadowBlur = 0;

        // bird
        ctx.save();
        ctx.translate(BIRD_X, y);
        const tilt = Math.max(-0.5, Math.min(0.9, vy / 600));
        ctx.rotate(tilt);
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.ellipse(0, 0, 20, 15, 0, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#f59e0b';
        const wingAngle = wing.t > 0 ? -0.7 : Math.sin(elapsed * 14) * 0.4;
        ctx.save();
        ctx.rotate(wingAngle);
        ctx.beginPath(); ctx.ellipse(-4, 2, 12, 7, -0.3, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(9, -5, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(11, -5, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fb923c';
        ctx.beginPath(); ctx.moveTo(18, -2); ctx.lineTo(30, 2); ctx.lineTo(18, 6); ctx.closePath(); ctx.fill();
        if (shields > 0) {
          ctx.strokeStyle = 'rgba(34,211,238,.85)';
          ctx.lineWidth = 2.5;
          ctx.shadowColor = '#22d3ee';
          ctx.shadowBlur = 16;
          ctx.beginPath(); ctx.arc(0, 0, 30 + Math.sin(elapsed * 8) * 2, 0, Math.PI * 2); ctx.stroke();
          ctx.shadowBlur = 0;
        }
        ctx.restore();

        for (const sp of sparks) {
          ctx.globalAlpha = Math.max(0, sp.life / 0.4);
          ctx.fillStyle = sp.col;
          ctx.beginPath(); ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 30);
        if (combo > 1) {
          ctx.fillStyle = '#fde047';
          ctx.fillText(`x${combo}`, 150, 30);
        }
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText(`BEST ${best}`, W / 2, 28);
        if (shields > 0 || magnetTime > 0) {
          ctx.textAlign = 'right';
          ctx.fillStyle = '#22d3ee';
          ctx.font = '700 14px system-ui, sans-serif';
          let tag = '';
          if (shields > 0) tag += `◆${shields} `;
          if (magnetTime > 0) tag += `✦${magnetTime.toFixed(1)}s`;
          ctx.fillText(tag.trim(), W - 18, 30);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 44);
        ctx.restore();
      } else {
        ctx.fillStyle = '#080e24';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '20px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score}`, 20, 30);
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(BIRD_X, y, 15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#22d3ee';
        for (const g of gates) { ctx.fillRect(g.x, 0, 60, g.gapY); ctx.fillRect(g.x, g.gapY + g.gap, 60, H); }
      }

      if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Game Over — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Tap or press Space / Restart to fly again' : 'Press P or Pause to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', key);
        canvas.removeEventListener('pointerdown', pointer);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (action === 'jump' && down) flap();
      }
    };
  }
};
export default engine;
