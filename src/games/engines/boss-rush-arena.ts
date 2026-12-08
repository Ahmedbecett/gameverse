import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Boss Rush Arena — original GameVerse Studio boss-fight action.
   Dodge patterns, charge shots, escalating bosses with HP bars and phases.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Bullet = { x: number; y: number; vx: number; vy: number; r: number; hostile: boolean; life: number; dmg?: number };
type Boss = { x: number; y: number; hp: number; maxHp: number; phase: number; t: number; pattern: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let px = W / 2, py = H - 80;
    let bullets: Bullet[] = [];
    let boss: Boss | null = null;
    let bossIdx = 0, score = 0, best = bestScore.get('boss-rush-arena');
    let invT = 0, shotCd = 0, charge = 0, charging = false;
    let paused = false, ended = false, started = false, betweenT = 0;
    let shake = 0, elapsed = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    const keys = new Set<string>();
    let pointerX: number | null = null, pointerDown = false;

    const BOSSES = [
      { name: 'HEX WARDEN', hp: 80, col: '#a855f7' },
      { name: 'VOID SERPENT', hp: 120, col: '#f43f5e' },
      { name: 'NEON COLOSSUS', hp: 180, col: '#22d3ee' }
    ];

    const spawnBoss = (i: number) => {
      const b = BOSSES[Math.min(i, BOSSES.length - 1)];
      boss = {
        x: W / 2,
        y: 100,
        hp: b.hp + i * 20,
        maxHp: b.hp + i * 20,
        phase: 1,
        t: 0,
        pattern: 0
      };
      bullets = [];
      betweenT = 0;
    };

    const reset = () => {
      px = W / 2; py = H - 80;
      bullets = []; boss = null;
      bossIdx = 0; score = 0;
      invT = 0; shotCd = 0; charge = 0; charging = false;
      paused = false; ended = false; started = false; betweenT = 1.5;
      shake = 0; elapsed = 0;
      particles = []; keys.clear();
      pointerX = null; pointerDown = false;
      hooks.onScore(0);
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 60 + (i % 4) * 40;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 160) particles.splice(0, particles.length - 160);
    };

    const die = () => {
      ended = true;
      audio.chord([330, 262, 196], 0.2, 'sawtooth', 0.05);
      if (score > best) { best = score; bestScore.submit('boss-rush-arena', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const winBoss = () => {
      if (!boss) return;
      score += 150 * (bossIdx + 1);
      burst(boss.x, boss.y, BOSSES[Math.min(bossIdx, 2)].col, 40);
      audio.chord([523, 659, 784], 0.14, 'triangle', 0.05);
      bossIdx++;
      if (bossIdx >= BOSSES.length) {
        boss = null;
        ended = true;
        score += Math.floor(invT > 0 ? 500 : 300);
        if (score > best) { best = score; bestScore.submit('boss-rush-arena', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
      } else {
        boss = null;
        betweenT = 2;
      }
      hooks.onScore(score);
    };

    const firePlayer = () => {
      if (shotCd > 0) return;
      const dmg = 2 + charge * 6;
      shotCd = Math.max(0.12, 0.25 - charge * 0.1);
      bullets.push({ x: px, y: py - 16, vx: 0, vy: -520, r: 4 + charge * 3, hostile: false, life: 2, dmg });
      charge = 0;
      charging = false;
      audio.beep(500 + dmg * 40, 0.05, 'square', 0.04, 700);
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      const k = e.key;
      if (down) {
        if (ended) { if (k === ' ' || k === 'Enter') reset(); return; }
        if (k === 'p' || k === 'P') { paused = !paused; return; }
        if (!started) { if (k === ' ' || k === 'Enter') { started = true; return; } }
        keys.add(k);
        if (k === ' ' || k === 'Enter') { charging = true; e.preventDefault?.(); }
      } else {
        keys.delete(k);
        if ((k === ' ' || k === 'Enter') && charging) firePlayer();
      }
    };
    const onPointer = (e: PointerEvent) => {
      audio.unlock();
      if (e.type === 'pointerup') { if (charging) firePlayer(); pointerDown = false; return; }
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      pointerDown = true;
      const rect = canvas.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) * W) / (rect.width || W);
      if (e.type === 'pointerdown') charging = true;
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', onPointer);
    canvas.addEventListener('pointerup', onPointer);
    canvas.addEventListener('pointermove', onPointer);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (invT > 0) invT -= dt;
        if (shotCd > 0) shotCd -= dt;
        if (charging) charge = Math.min(1, charge + dt * 1.2);

        // player move
        let sx = 0;
        if (keys.has('ArrowLeft') || keys.has('a')) sx -= 1;
        if (keys.has('ArrowRight') || keys.has('d')) sx += 1;
        if (pointerX !== null && pointerDown) {
          sx = Math.max(-1, Math.min(1, (pointerX - px) / 40));
        }
        px += sx * 340 * dt;
        px = Math.max(24, Math.min(W - 24, px));

        if (betweenT > 0) {
          betweenT -= dt;
          if (betweenT <= 0) spawnBoss(bossIdx);
        }

        // boss AI
        if (boss) {
          boss.t += dt;
          boss.x = W / 2 + Math.sin(boss.t * 0.8) * (160 + bossIdx * 30);
          boss.y = 90 + Math.sin(boss.t * 1.3) * 24;
          boss.phase = boss.hp < boss.maxHp * 0.4 ? 2 : 1;

          // patterns
          boss.pattern -= dt;
          if (boss.pattern <= 0) {
            boss.pattern = boss.phase === 2 ? 0.45 : 0.7;
            const n = boss.phase === 2 ? 8 + bossIdx * 2 : 5 + bossIdx;
            const speed = 140 + bossIdx * 30 + (boss.phase === 2 ? 40 : 0);
            if (bossIdx === 0) {
              // radial burst
              for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2 + boss.t;
                bullets.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 7, hostile: true, life: 5 });
              }
            } else if (bossIdx === 1) {
              // aimed fan
              const base = Math.atan2(py - boss.y, px - boss.x);
              for (let i = -2; i <= 2; i++) {
                const a = base + i * 0.25;
                bullets.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 7, hostile: true, life: 5 });
              }
            } else {
              // spiral
              for (let i = 0; i < 3; i++) {
                const a = boss.t * 3 + (i * Math.PI * 2) / 3;
                bullets.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 8, hostile: true, life: 5 });
              }
            }
            audio.beep(220 + bossIdx * 40, 0.06, 'square', 0.03);
          }
        }

        // bullets
        for (const b of bullets) {
          if (!b.hostile && boss) {
            // hit boss
            if (Math.hypot(b.x - boss.x, b.y - boss.y) < 48 + b.r) {
              b.life = 0;
              boss.hp -= b.dmg ?? 2;
              burst(b.x, b.y, '#fde047', 6);
              if (boss.hp <= 0) winBoss();
              else {
                audio.beep(360, 0.04, 'square', 0.03);
                score += 3;
                hooks.onScore(score);
              }
            }
          }
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.life -= dt;
          if (b.hostile && invT <= 0) {
            if (Math.hypot(b.x - px, b.y - py) < b.r + 12) {
              b.life = 0;
              invT = 1.4;
              shake = 10;
              burst(px, py, '#f43f5e', 20);
              audio.beep(150, 0.16, 'sawtooth', 0.05, 80);
              if (boss) score = Math.max(0, score - 40);
              hooks.onScore(score);
            }
          }
        }
        bullets = bullets.filter((b) => b.life > 0 && b.x > -40 && b.x < W + 40 && b.y > -40 && b.y < H + 40);

        // passive charge while holding
        if (charging && shotCd <= 0 && charge >= 1) firePlayer();

        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        score += Math.floor(dt * 2);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.7);
        bg.addColorStop(0, '#12081a');
        bg.addColorStop(1, '#03060f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(226,232,240,.4)';
        for (let i = 0; i < 40; i++) ctx.fillRect((i * 97) % W, (i * 53) % H, 1.5, 1.5);

        // boss
        if (boss) {
          const col = BOSSES[Math.min(bossIdx, 2)].col;
          ctx.fillStyle = col;
          ctx.shadowColor = col;
          ctx.shadowBlur = 24;
          ctx.beginPath();
          const r = 44;
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + elapsed;
            const hx = boss.x + Math.cos(a) * r;
            const hy = boss.y + Math.sin(a) * r;
            if (i) ctx.lineTo(hx, hy);
            else ctx.moveTo(hx, hy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#0f172a';
          ctx.beginPath(); ctx.arc(boss.x, boss.y, 16, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fde047';
          ctx.beginPath(); ctx.arc(boss.x, boss.y, 8, 0, Math.PI * 2); ctx.fill();

          // HP bar
          ctx.fillStyle = 'rgba(15,23,42,.85)';
          ctx.fillRect(W / 2 - 160, 24, 320, 16);
          ctx.fillStyle = col;
          ctx.fillRect(W / 2 - 158, 26, 316 * Math.max(0, boss.hp / boss.maxHp), 12);
          ctx.strokeStyle = 'rgba(255,255,255,.3)';
          ctx.strokeRect(W / 2 - 160, 24, 320, 16);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '700 12px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${BOSSES[Math.min(bossIdx, 2)].name}${boss.phase === 2 ? ' · ENRAGED' : ''}`, W / 2, 32);
        }

        for (const b of bullets) {
          ctx.fillStyle = b.hostile ? '#f43f5e' : '#fde047';
          ctx.shadowColor = ctx.fillStyle as string;
          ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
        }

        // player
        if (invT <= 0 || Math.floor(elapsed * 14) % 2 === 0) {
          ctx.fillStyle = '#22d3ee';
          ctx.shadowColor = '#22d3ee';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.moveTo(px, py - 16);
          ctx.lineTo(px - 12, py + 12);
          ctx.lineTo(px, py + 6);
          ctx.lineTo(px + 12, py + 12);
          ctx.closePath();
          ctx.fill();
          ctx.shadowBlur = 0;
          if (charging) {
            ctx.strokeStyle = `rgba(253,224,71,${0.4 + charge * 0.6})`;
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(px, py, 18 + charge * 10, 0, Math.PI * 2); ctx.stroke();
          }
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 16, 64);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText(`BOSS ${bossIdx + 1}/${BOSSES.length} · BEST ${best}`, W - 16, 64);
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
        ctx.fillText(`Score: ${score} Boss: ${bossIdx + 1}`, 20, 30);
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath(); ctx.arc(px, py, 12, 0, Math.PI * 2); ctx.fill();
        if (boss) {
          ctx.fillStyle = '#a855f7';
          ctx.beginPath(); ctx.arc(boss.x, boss.y, 40, 0, Math.PI * 2); ctx.fill();
        }
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('BOSS RUSH ARENA', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('← → / pointer to move · hold Space / click to charge · release to fire', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? (bossIdx >= 3 ? `All Bosses Down — Score ${score}` : `Defeated — Score ${score}`) : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Space / Restart for another run' : 'Press P or Pause to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', key);
        window.removeEventListener('keyup', key);
        canvas.removeEventListener('pointerdown', onPointer);
        canvas.removeEventListener('pointerup', onPointer);
        canvas.removeEventListener('pointermove', onPointer);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (action === 'left') { down ? keys.add('ArrowLeft') : keys.delete('ArrowLeft'); }
        if (action === 'right') { down ? keys.add('ArrowRight') : keys.delete('ArrowRight'); }
        if (action === 'jump') {
          if (down) { if (!started) started = true; else charging = true; }
          else if (charging) firePlayer();
        }
      }
    };
  }
};
export default engine;
