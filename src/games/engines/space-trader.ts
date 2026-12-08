import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Space Trader — original GameVerse Studio buy-low sell-high run.
   Dock at planets, dodge pirates, hit the profit target.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Planet = { x: number; y: number; r: number; name: string; buy: number; sell: number; col: string };
type Pirate = { x: number; y: number; hp: number; vx: number; vy: number };
type Bullet = { x: number; y: number; vx: number; vy: number; life: number; foe: boolean };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let ship = { x: W / 2, y: H / 2 };
    let planets: Planet[] = [];
    let pirates: Pirate[] = [];
    let bullets: Bullet[] = [];
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let credits = 200, cargo = 0, cargoMax = 10;
    let score = 0, best = bestScore.get('space-trader');
    let tradeCool = 0, fireCool = 0, pirateT = 4;
    let target = 2000, profitRun = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, invuln = 0;
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];
    const keys = new Set<string>();

    const reset = () => {
      ship = { x: W / 2, y: H / 2 };
      planets = [
        { x: 120, y: 120, r: 34, name: 'FERROX', buy: 30, sell: 55, col: '#a855f7' },
        { x: W - 130, y: 140, r: 30, name: 'AURUM', buy: 70, sell: 120, col: '#fde047' },
        { x: 140, y: H - 130, r: 28, name: 'ICEVEIL', buy: 45, sell: 90, col: '#22d3ee' },
        { x: W - 140, y: H - 140, r: 32, name: 'VERDAN', buy: 20, sell: 48, col: '#22c55e' }
      ];
      pirates = []; bullets = [];
      credits = 200; cargo = 0;
      score = 0; tradeCool = 0; fireCool = 0; pirateT = 4;
      target = 2000; profitRun = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; invuln = 0;
      particles = []; floats = []; keys.clear();
      hooks.onScore(0);
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 35;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 150) particles.splice(0, particles.length - 150);
    };

    const nearPlanet = (): Planet | null => {
      for (const p of planets) {
        if (Math.hypot(p.x - ship.x, p.y - ship.y) < p.r + 36) return p;
      }
      return null;
    };

    const trade = (mode: 'buy' | 'sell') => {
      const p = nearPlanet();
      if (!p || tradeCool > 0 || ended) return;
      tradeCool = 0.4;
      if (mode === 'buy') {
        if (cargo >= cargoMax || credits < p.buy) {
          audio.beep(160, 0.08, 'square', 0.035);
          floats.push({ x: ship.x, y: ship.y - 30, text: cargo >= cargoMax ? 'FULL' : 'NO ₡', life: 0.5, col: '#f43f5e' });
          return;
        }
        credits -= p.buy;
        cargo++;
        audio.beep(520, 0.06, 'triangle', 0.04);
        floats.push({ x: ship.x, y: ship.y - 30, text: `BUY −${p.buy}`, life: 0.6, col: '#f59e0b' });
      } else {
        if (cargo <= 0) {
          audio.beep(160, 0.08, 'square', 0.035);
          return;
        }
        credits += p.sell;
        cargo--;
        profitRun += p.sell;
        score += p.sell;
        audio.beep(880, 0.07, 'triangle', 0.045);
        floats.push({ x: ship.x, y: ship.y - 30, text: `SELL +${p.sell}`, life: 0.6, col: '#34d399' });
        if (credits >= target) {
          ended = true;
          score += credits;
          audio.chord([523, 659, 784, 1047], 0.18, 'triangle', 0.05);
          if (score > best) { best = score; bestScore.submit('space-trader', score); }
          hooks.onScore(score);
          hooks.onEnd(score);
          return;
        }
      }
      hooks.onScore(score);
    };

    const fire = () => {
      if (fireCool > 0 || ended || paused || !started) return;
      fireCool = 0.25;
      bullets.push({ x: ship.x, y: ship.y, vx: 0, vy: -420, life: 1.4, foe: false });
      audio.beep(480, 0.05, 'square', 0.04, 700);
    };

    const hurt = () => {
      if (invuln > 0) return;
      invuln = 1.2;
      shake = 12;
      credits = Math.max(0, credits - 40);
      burst(ship.x, ship.y, '#f43f5e', 18);
      audio.chord([300, 220, 150], 0.14, 'sawtooth', 0.05);
      floats.push({ x: ship.x, y: ship.y - 30, text: '−40 ₡', life: 0.7, col: '#f43f5e' });
      if (credits <= 0 && cargo <= 0) {
        ended = true;
        if (score > best) { best = score; bestScore.submit('space-trader', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
      }
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      const k = e.key;
      if (down) {
        if (ended) { if (k === ' ' || k === 'Enter') reset(); return; }
        if (!started) { if (k === ' ' || k === 'Enter') { started = true; return; } }
        if (k === 'p' || k === 'P') { paused = !paused; return; }
        keys.add(k);
        if (k === ' ') { fire(); e.preventDefault?.(); }
        if (k === 'b' || k === '1') trade('buy');
        if (k === 's' || k === '2') trade('sell');
      } else keys.delete(k);
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      const rect = canvas.getBoundingClientRect();
      const py = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      if (py > H - 70) {
        const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
        if (px < W * 0.4) trade('buy');
        else if (px < W * 0.8) trade('sell');
        else fire();
      } else {
        fire();
      }
    };
    const onMove = (e: PointerEvent) => {
      if (ended || paused || !started || e.buttons === 0) return;
      const rect = canvas.getBoundingClientRect();
      ship.x = Math.max(24, Math.min(W - 24, ((e.clientX - rect.left) * W) / (rect.width || rect.width)));
      ship.y = Math.max(40, Math.min(H - 40, ((e.clientY - rect.top) * H) / (rect.height || rect.height)));
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        invuln = Math.max(0, invuln - dt);
        tradeCool = Math.max(0, tradeCool - dt);
        fireCool = Math.max(0, fireCool - dt);

        const speed = 260;
        if (keys.has('ArrowLeft') || keys.has('a')) ship.x -= speed * dt;
        if (keys.has('ArrowRight') || keys.has('d')) ship.x += speed * dt;
        if (keys.has('ArrowUp') || keys.has('w')) ship.y -= speed * dt;
        if (keys.has('ArrowDown') || keys.has('s')) ship.y += speed * dt;
        ship.x = Math.max(24, Math.min(W - 24, ship.x));
        ship.y = Math.max(40, Math.min(H - 40, ship.y));

        pirateT -= dt;
        if (pirateT <= 0) {
          pirateT = Math.max(2, 5 - elapsed * 0.03);
          const edge = (Math.random() * 4) | 0;
          let px = 0, py = 0;
          if (edge === 0) { px = -20; py = 60 + Math.random() * (H - 120); }
          else if (edge === 1) { px = W + 20; py = 60 + Math.random() * (H - 120); }
          else if (edge === 2) { px = 40 + Math.random() * (W - 80); py = -20; }
          else { px = 40 + Math.random() * (W - 80); py = H + 20; }
          pirates.push({ x: px, y: py, hp: 2, vx: 0, vy: 0 });
          if (elapsed > 40 && Math.random() < 0.4) {
            pirates.push({ x: px + 30, y: py + 20, hp: 1, vx: 0, vy: 0 });
          }
        }

        for (const p of pirates) {
          const ang = Math.atan2(ship.y - p.y, ship.x - p.x);
          p.vx = Math.cos(ang) * 90;
          p.vy = Math.sin(ang) * 90;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (Math.hypot(p.x - ship.x, p.y - ship.y) < 28) {
            p.hp = 0;
            hurt();
          }
        }

        for (const b of bullets) {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.life -= dt;
          if (b.foe) {
            if (Math.hypot(b.x - ship.x, b.y - ship.y) < 18) {
              b.life = 0;
              hurt();
            }
          } else {
            for (const p of pirates) {
              if (p.hp <= 0 || b.life <= 0) continue;
              if (Math.hypot(b.x - p.x, b.y - p.y) < 24) {
                b.life = 0;
                p.hp--;
                if (p.hp <= 0) {
                  score += 40;
                  credits += 25;
                  burst(p.x, p.y, '#f43f5e', 14);
                  audio.beep(700, 0.07, 'triangle', 0.05);
                  floats.push({ x: p.x, y: p.y, text: '+25 ₡', life: 0.6, col: '#fde047' });
                  hooks.onScore(score);
                }
                break;
              }
            }
          }
        }
        pirates = pirates.filter((p) => p.hp > 0);
        bullets = bullets.filter((b) => b.life > 0 && b.x > -30 && b.x < W + 30 && b.y > -30 && b.y < H + 30);

        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 30 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#020617');
        bg.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(226,232,240,.7)';
        for (let i = 0; i < 70; i++) {
          ctx.fillRect((i * 97) % W, (i * 53) % H, 1.5, 1.5);
        }

        for (const p of planets) {
          ctx.fillStyle = p.col;
          ctx.shadowColor = p.col;
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = 'rgba(15,23,42,.35)';
          ctx.beginPath();
          ctx.arc(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '700 11px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(p.name, p.x, p.y + p.r + 12);
          ctx.font = '600 10px system-ui, sans-serif';
          ctx.fillStyle = '#94a3b8';
          ctx.fillText(`▼${p.buy} ▲${p.sell}`, p.x, p.y + p.r + 24);
        }

        for (const pr of pirates) {
          ctx.fillStyle = '#ef4444';
          ctx.shadowColor = '#f87171';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.moveTo(pr.x, pr.y - 14);
          ctx.lineTo(pr.x + 16, pr.y + 12);
          ctx.lineTo(pr.x, pr.y + 6);
          ctx.lineTo(pr.x - 16, pr.y + 12);
          ctx.closePath();
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        for (const b of bullets) {
          ctx.fillStyle = b.foe ? '#f43f5e' : '#fde047';
          ctx.shadowColor = ctx.fillStyle as string;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        if (invuln <= 0 || Math.floor(elapsed * 12) % 2 === 0) {
          ctx.fillStyle = '#22d3ee';
          ctx.shadowColor = '#67e8f9';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.moveTo(ship.x, ship.y - 16);
          ctx.lineTo(ship.x + 14, ship.y + 14);
          ctx.lineTo(ship.x, ship.y + 8);
          ctx.lineTo(ship.x - 14, ship.y + 14);
          ctx.closePath();
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.7);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 15px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(f.text, f.x, f.y);
        }
        ctx.globalAlpha = 1;

        // HUD
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`₡ ${credits}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`CARGO ${cargo}/${cargoMax} · TARGET ${target}`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#fde047';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.fillText(`SCORE ${score}`, W - 18, 32);

        // trade bar
        ctx.fillStyle = 'rgba(15,23,42,.85)';
        ctx.fillRect(0, H - 60, W, 60);
        const near = nearPlanet();
        ctx.fillStyle = near ? '#22c55e' : '#475569';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('BUY [B]', W * 0.2, H - 30);
        ctx.fillStyle = near ? '#22d3ee' : '#475569';
        ctx.fillText('SELL [S]', W * 0.5, H - 30);
        ctx.fillStyle = '#fde047';
        ctx.fillText('FIRE [SPACE]', W * 0.8, H - 30);

        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 66);
        ctx.restore();
      } else {
        ctx.fillStyle = '#1e1b4b';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Credits: ${credits} Cargo: ${cargo} Score: ${score}`, 20, 30);
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath(); ctx.arc(ship.x, ship.y, 14, 0, Math.PI * 2); ctx.fill();
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.75)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('SPACE TRADER', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('WASD / drag to fly · near planet: B buy, S sell · space fires · reach ₡2000', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.78)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? (credits >= target ? `Tycoon! — Score ${score}` : `Broke — Score ${score}`) : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `₡ ${credits} · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', key);
        window.removeEventListener('keyup', key);
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointermove', onMove);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (!started) { if (action === 'jump') started = true; return; }
        if (ended) { if (action === 'jump') reset(); return; }
        if (action === 'left') ship.x = Math.max(24, ship.x - 36);
        else if (action === 'right') ship.x = Math.min(W - 24, ship.x + 36);
        else if (action === 'jump') fire();
      }
    };
  }
};
export default engine;
