import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Tower King — original GameVerse Studio castle defense archer.
   Auto-aim bow, hold to charge power shot, waves of goblins, gold upgrades.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Goblin = { x: number; y: number; hp: number; maxHp: number; speed: number; alive: boolean; w: number };
type Arrow = { x: number; y: number; vx: number; vy: number; dmg: number; alive: boolean; charged: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    const CASTLE_X = 90;
    const GROUND = H - 70;

    let goblins: Goblin[] = [];
    let arrows: Arrow[] = [];
    let gold = 60, score = 0, best = bestScore.get('tower-king');
    let wave = 0, toSpawn = 0, spawnT = 0, betweenT = 3;
    let castleHp = 10, maxCastleHp = 10;
    let power = 0, charging = false, aimA = -0.5;
    let dmgLv = 1, rateLv = 1, fireCd = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const archer = { x: CASTLE_X + 30, y: GROUND - 70 };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 30;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 140) particles.splice(0, particles.length - 140);
    };

    const reset = () => {
      goblins = []; arrows = [];
      gold = 60; score = 0; wave = 0; toSpawn = 0; spawnT = 0; betweenT = 3;
      castleHp = 10; maxCastleHp = 10;
      power = 0; charging = false; aimA = -0.5;
      dmgLv = 1; rateLv = 1; fireCd = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; particles = [];
      hooks.onScore(0);
    };

    const die = () => {
      ended = true;
      audio.chord([330, 262, 196], 0.2, 'sawtooth', 0.05);
      if (score > best) { best = score; bestScore.submit('tower-king', score); }
      hooks.onScore(score);
      hooks.onEnd(score);
    };

    const nextWave = () => {
      wave++;
      toSpawn = 4 + wave * 2;
      spawnT = 0.5;
      betweenT = 0;
      gold += 20 + wave * 4;
      audio.beep(300, 0.1, 'square', 0.04, 450);
      hooks.onScore(score);
    };

    const fire = (charged: number) => {
      const speed = 420 + charged * 320;
      arrows.push({
        x: archer.x,
        y: archer.y,
        vx: Math.cos(aimA) * speed,
        vy: Math.sin(aimA) * speed,
        dmg: dmgLv * (1 + charged * 1.5),
        alive: true,
        charged
      });
      audio.beep(500 + charged * 200, 0.06, 'triangle', 0.04, 700);
    };

    const onPointer = (e: PointerEvent) => {
      audio.unlock();
      if (e.type === 'pointerup') {
        if (charging) { fire(power); charging = false; power = 0; }
        return;
      }
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const py = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      aimA = Math.atan2(py - archer.y, px - archer.x);
      if (e.type === 'pointerdown') { charging = true; power = 0.1; }
    };
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      if (ended && down && (e.key === ' ' || e.key === 'Enter')) { reset(); return; }
      if (!started && down) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (down && (e.key === 'p' || e.key === 'P')) { paused = !paused; return; }
      if (down && e.key === 'ArrowUp') aimA = Math.max(-1.3, aimA - 0.06);
      if (down && e.key === 'ArrowDown') aimA = Math.min(0.2, aimA + 0.06);
      if (e.key === ' ' || e.key === 'Enter') {
        if (down) { charging = true; power = Math.max(power, 0.1); }
        else { fire(power); charging = false; power = 0; }
        e.preventDefault?.();
      }
      if (down && e.key === 'b' && gold >= 50) {
        gold -= 50; dmgLv++;
        audio.beep(660, 0.1, 'sine', 0.05, 990);
      }
      if (down && e.key === 'r' && gold >= 60) {
        gold -= 60; rateLv++;
        audio.beep(720, 0.1, 'sine', 0.05, 1080);
      }
      if (down && e.key === 'h' && gold >= 40) {
        gold -= 40; maxCastleHp++; castleHp = maxCastleHp;
        audio.beep(560, 0.1, 'triangle', 0.05, 760);
      }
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
        if (charging && !ended) {
          power = Math.min(1, power + dt * 0.85);
        }

        if (toSpawn > 0) {
          spawnT -= dt;
          if (spawnT <= 0) {
            const hp = 3 + wave * 2;
            goblins.push({
              x: W + 30,
              y: GROUND - 24 + (Math.random() - 0.5) * 10,
              hp,
              maxHp: hp,
              speed: 35 + wave * 4 + Math.random() * 15,
              alive: true,
              w: 28
            });
            toSpawn--;
            spawnT = Math.max(0.3, 0.8 - wave * 0.02);
          }
        } else if (goblins.length === 0) {
          betweenT -= dt;
          if (betweenT <= 0) nextWave();
        }

        // auto fire when not charging at nearest
        fireCd -= dt;
        if (!charging && fireCd <= 0 && goblins.length) {
          const nearest = goblins.reduce((a, b) => (b.x < a.x ? b : a));
          aimA = Math.atan2(nearest.y - archer.y, nearest.x - archer.x);
          fire(0.2);
          fireCd = Math.max(0.35, 0.85 - rateLv * 0.08);
        }

        for (const a of arrows) {
          if (!a.alive) continue;
          a.vy += 500 * dt;
          a.x += a.vx * dt;
          a.y += a.vy * dt;
          if (a.x > W + 30 || a.y > H + 30 || a.x < -30) { a.alive = false; continue; }
          for (const g of goblins) {
            if (!g.alive) continue;
            if (Math.abs(a.x - g.x) < g.w / 2 + 6 && Math.abs(a.y - (g.y - 10)) < 24) {
              g.hp -= a.dmg;
              a.alive = false;
              burst(a.x, a.y, '#fde047', 6);
              if (g.hp <= 0) {
                g.alive = false;
                const pts = 15 + wave;
                score += pts;
                gold += 6 + wave;
                burst(g.x, g.y - 10, '#4ade80', 14);
                audio.beep(580 + Math.random() * 100, 0.06, 'triangle', 0.04);
                hooks.onScore(score);
              } else {
                audio.beep(360, 0.04, 'square', 0.03);
              }
              break;
            }
          }
        }

        for (const g of goblins) {
          if (!g.alive) continue;
          g.x -= g.speed * dt;
          if (g.x <= CASTLE_X + 40) {
            g.alive = false;
            castleHp--;
            shake = 10;
            burst(CASTLE_X + 40, g.y, '#f43f5e', 16);
            audio.beep(150, 0.14, 'sawtooth', 0.05, 80);
            hooks.onScore(score);
            if (castleHp <= 0) die();
          }
        }

        arrows = arrows.filter((a) => a.alive);
        goblins = goblins.filter((g) => g.alive);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 200 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0a1020');
        bg.addColorStop(0.7, '#152038');
        bg.addColorStop(1, '#1a2a1a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        // moon
        ctx.fillStyle = 'rgba(226,232,240,.15)';
        ctx.beginPath(); ctx.arc(W - 90, 70, 36, 0, Math.PI * 2); ctx.fill();

        // ground
        ctx.fillStyle = '#1a2e1a';
        ctx.fillRect(0, GROUND, W, H - GROUND);
        ctx.fillStyle = '#2d5a2d';
        ctx.fillRect(0, GROUND, W, 6);

        // castle
        ctx.fillStyle = '#475569';
        ctx.shadowColor = '#64748b';
        ctx.shadowBlur = 8;
        ctx.fillRect(CASTLE_X - 40, GROUND - 110, 80, 110);
        ctx.fillStyle = '#334155';
        ctx.fillRect(CASTLE_X - 50, GROUND - 130, 24, 130);
        ctx.fillRect(CASTLE_X + 26, GROUND - 130, 24, 130);
        ctx.shadowBlur = 0;
        // hp pips
        for (let i = 0; i < maxCastleHp; i++) {
          ctx.fillStyle = i < castleHp ? '#f43f5e' : 'rgba(148,163,184,.3)';
          ctx.fillRect(CASTLE_X - 40 + (i % 5) * 14, GROUND - 148 + Math.floor(i / 5) * 10, 10, 6);
        }

        // archer
        ctx.fillStyle = '#fde047';
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.arc(archer.x, archer.y, 12, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        // bow
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(archer.x, archer.y, 22, aimA - 0.7, aimA + 0.7);
        ctx.stroke();
        if (charging) {
          ctx.strokeStyle = `rgba(253,224,71,${0.4 + power * 0.6})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 8]);
          ctx.beginPath();
          ctx.moveTo(archer.x, archer.y);
          ctx.lineTo(archer.x + Math.cos(aimA) * (80 + power * 120), archer.y + Math.sin(aimA) * (80 + power * 120));
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(15,23,42,.85)';
          ctx.fillRect(archer.x - 30, archer.y + 24, 60, 8);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(archer.x - 28, archer.y + 26, 56 * power, 4);
        }

        for (const g of goblins) {
          ctx.fillStyle = '#4ade80';
          ctx.shadowColor = '#22c55e';
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(g.x - 14, g.y - 34, 28, 34, 4) : ctx.rect(g.x - 14, g.y - 34, 28, 34);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#052e16';
          ctx.beginPath(); ctx.arc(g.x - 5, g.y - 24, 3, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(g.x + 5, g.y - 24, 3, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(15,23,42,.8)';
          ctx.fillRect(g.x - 14, g.y - 42, 28, 4);
          ctx.fillStyle = g.hp / g.maxHp > 0.4 ? '#34d399' : '#f43f5e';
          ctx.fillRect(g.x - 14, g.y - 42, 28 * Math.max(0, g.hp / g.maxHp), 4);
        }

        for (const a of arrows) {
          if (!a.alive) continue;
          const ang = Math.atan2(a.vy, a.vx);
          ctx.save();
          ctx.translate(a.x, a.y);
          ctx.rotate(ang);
          ctx.strokeStyle = a.charged > 0.5 ? '#fde047' : '#e2e8f0';
          ctx.lineWidth = a.charged > 0.5 ? 3 : 2;
          ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(8, 0); ctx.stroke();
          ctx.fillStyle = ctx.strokeStyle as string;
          ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(4, -4); ctx.lineTo(4, 4); ctx.closePath(); ctx.fill();
          ctx.restore();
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
        ctx.fillText(`🏆 ${score}`, 16, 30);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(`WAVE ${wave}${toSpawn > 0 ? ` (${toSpawn})` : betweenT > 0 ? ` · ${Math.ceil(betweenT)}s` : ''}`, W / 2, 30);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#fde047';
        ctx.fillText(`💰 ${gold} · ATK ${dmgLv} · ROF ${rateLv}`, W - 16, 30);
        // upgrade hints
        ctx.textAlign = 'left';
        ctx.font = '11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.7)';
        ctx.fillText(`[B] dmg $50 · [R] rate $60 · [H] wall $40`, 16, 50);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 12);
        ctx.restore();
      } else {
        ctx.fillStyle = '#152038';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Gold: ${gold} Wave: ${wave} Castle: ${castleHp}`, 20, 30);
        ctx.fillStyle = '#475569';
        ctx.fillRect(CASTLE_X - 40, GROUND - 110, 80, 110);
        ctx.fillStyle = '#4ade80';
        for (const g of goblins) ctx.fillRect(g.x - 12, g.y - 30, 24, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('TOWER KING', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Hold to charge · aim with pointer / ↑ ↓ · release to loose · B/R/H upgrades', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Castle Fell — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `Held ${wave} waves · Space / Restart` : 'Press P or Pause to resume', W / 2, H / 2 + 26);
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
        if (action === 'jump') {
          if (down) { if (!started) started = true; else { charging = true; power = Math.max(power, 0.1); } }
          else if (charging) { fire(power); charging = false; power = 0; }
        }
      }
    };
  }
};
export default engine;
