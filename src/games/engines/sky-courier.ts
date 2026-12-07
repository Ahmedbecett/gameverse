import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Sky Courier — original GameVerse Studio parallax delivery flyer.
   Steer a paper plane through ring checkpoints, deliver packages, dodge birds.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Ring = { x: number; y: number; r: number; got: boolean; missed: boolean };
type Bird = { x: number; y: number; vx: number; flap: number };
type Parcel = { x: number; y: number; vy: number; alive: boolean };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let py = H / 2, vy = 0;
    let rings: Ring[] = [];
    let birds: Bird[] = [];
    let parcels: Parcel[] = [];
    let clouds: { x: number; y: number; s: number }[] = [];
    let score = 0, best = bestScore.get('sky-courier');
    let delivered = 0, combo = 0, fuel = 100, lives = 3;
    let dist = 0, speed = 160, spawnT = 1, birdT = 2;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, holding = false;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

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
      py = H / 2; vy = 0;
      rings = []; birds = []; parcels = [];
      clouds = Array.from({ length: 6 }, (_, i) => ({
        x: Math.random() * W,
        y: 40 + Math.random() * (H - 120),
        s: 0.5 + Math.random() * 1.2
      }));
      score = 0; delivered = 0; combo = 0; fuel = 100; lives = 3;
      dist = 0; speed = 160; spawnT = 1; birdT = 2.5;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; holding = false;
      particles = []; floats = [];
      hooks.onScore(0);
      // initial ring
      rings.push({ x: W + 80, y: 80 + Math.random() * (H - 160), r: 34, got: false, missed: false });
    };

    const die = () => {
      lives--;
      combo = 0;
      shake = 12;
      burst(80, py, '#f43f5e', 20);
      audio.chord([300, 220, 150], 0.18, 'sawtooth', 0.05);
      if (lives <= 0) {
        ended = true;
        score += delivered * 10;
        if (score > best) { best = score; bestScore.submit('sky-courier', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
      } else {
        py = H / 2;
        vy = 0;
        fuel = Math.max(fuel, 40);
        hooks.onScore(score);
      }
    };

    const setHolding = (h: boolean) => {
      holding = h;
      if (h && !ended) audio.unlock();
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      const down = e.type === 'keydown';
      if (down) {
        if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
        if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
        if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
        if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') {
          setHolding(true);
          e.preventDefault?.();
        }
      } else {
        if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') setHolding(false);
      }
    };
    const down = () => {
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      setHolding(true);
    };
    const up = () => setHolding(false);
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    canvas.addEventListener('pointerleave', up);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        speed = Math.min(320, 160 + dist * 0.004);

        // physics
        if (holding) {
          vy -= 900 * dt;
          fuel = Math.max(0, fuel - dt * 18);
        } else {
          vy += 700 * dt;
          fuel = Math.min(100, fuel + dt * 6);
        }
        vy = Math.max(-380, Math.min(380, vy));
        py += vy * dt;
        if (py < 24 || py > H - 24) {
          py = Math.max(24, Math.min(H - 24, py));
          die();
        }
        dist += speed * dt;
        score += Math.floor(speed * dt * 0.5);

        // clouds
        for (const c of clouds) {
          c.x -= speed * 0.3 * c.s * dt;
          if (c.x < -80) {
            c.x = W + 80;
            c.y = 40 + Math.random() * (H - 120);
          }
        }

        // rings
        spawnT -= dt;
        if (spawnT <= 0) {
          rings.push({
            x: W + 60,
            y: 60 + Math.random() * (H - 120),
            r: 30 + Math.random() * 14,
            got: false,
            missed: false
          });
          spawnT = Math.max(0.9, 1.8 - dist * 0.0003);
        }
        for (const r of rings) {
          r.x -= speed * dt;
          if (!r.got && !r.missed) {
            const dx = 80 - r.x;
            const dy = py - r.y;
            if (Math.hypot(dx, dy) < r.r - 4) {
              r.got = true;
              delivered++;
              combo++;
              const pts = 30 + Math.min(70, combo * 10);
              score += pts;
              audio.beep(700 + Math.min(combo, 10) * 40, 0.07, 'triangle', 0.05);
              burst(r.x, r.y, '#22d3ee', 16);
              floats.push({ x: r.x, y: r.y - 20, text: `+${pts}`, life: 0.7, col: '#fde047' });
              hooks.onScore(score);
            } else if (r.x < 60) {
              r.missed = true;
              combo = 0;
              audio.beep(220, 0.08, 'sine', 0.03);
            }
          }
        }
        rings = rings.filter((r) => r.x > -60);

        // birds
        birdT -= dt;
        if (birdT <= 0) {
          birdT = Math.max(1.2, 3 - dist * 0.0005);
          const fromRight = Math.random() < 0.7;
          birds.push({
            x: fromRight ? W + 40 : -40,
            y: 50 + Math.random() * (H - 100),
            vx: (fromRight ? -1 : 1) * (80 + Math.random() * 80),
            flap: Math.random() * Math.PI * 2
          });
        }
        for (const b of birds) {
          b.x += b.vx * dt;
          b.flap += dt * 12;
          if (Math.hypot(b.x - 80, b.y - py) < 26) {
            b.vx = 0;
            b.y = -100;
            die();
          }
        }
        birds = birds.filter((b) => b.x > -60 && b.x < W + 60 && b.y > -50);

        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 36 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0b1d3a');
        bg.addColorStop(0.5, '#1a3a5c');
        bg.addColorStop(1, '#2d1b4e');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // sun
        ctx.fillStyle = 'rgba(253,224,71,.35)';
        ctx.beginPath(); ctx.arc(W - 100, 70, 40, 0, Math.PI * 2); ctx.fill();

        // clouds
        for (const c of clouds) {
          ctx.fillStyle = `rgba(226,232,240,${0.12 + c.s * 0.06})`;
          ctx.beginPath();
          ctx.ellipse(c.x, c.y, 40 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
          ctx.ellipse(c.x + 25 * c.s, c.y + 4, 28 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // ground strip
        ctx.fillStyle = 'rgba(16,185,129,.25)';
        ctx.fillRect(0, H - 18, W, 18);
        ctx.fillStyle = 'rgba(5,150,105,.4)';
        ctx.fillRect(0, H - 18, W, 4);

        for (const r of rings) {
          const col = r.got ? '#34d399' : r.missed ? 'rgba(148,163,184,.4)' : '#22d3ee';
          ctx.strokeStyle = col;
          ctx.lineWidth = 6;
          ctx.shadowColor = col;
          ctx.shadowBlur = r.got ? 0 : 14;
          ctx.beginPath();
          ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.shadowBlur = 0;
          if (!r.got && !r.missed) {
            ctx.strokeStyle = 'rgba(255,255,255,.35)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(r.x, r.y, r.r - 6, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        for (const b of birds) {
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(b.x - 12, b.y + Math.sin(b.flap) * 8);
          ctx.lineTo(b.x, b.y);
          ctx.lineTo(b.x + 12, b.y + Math.sin(b.flap + Math.PI) * 8);
          ctx.stroke();
        }

        // plane
        ctx.save();
        ctx.translate(80, py);
        ctx.rotate(Math.max(-0.5, Math.min(0.5, vy / 500)));
        // body
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(28, 0);
        ctx.lineTo(-18, -10);
        ctx.lineTo(-12, 0);
        ctx.lineTo(-18, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // wing
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.moveTo(4, 0);
        ctx.lineTo(-8, -16);
        ctx.lineTo(-14, 0);
        ctx.closePath();
        ctx.fill();
        // trail
        if (holding) {
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.moveTo(-14, -4);
          ctx.lineTo(-30 - Math.random() * 10, 0);
          ctx.lineTo(-14, 4);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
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

        // fuel bar
        ctx.fillStyle = 'rgba(148,163,184,.3)';
        ctx.fillRect(18, 44, 120, 10);
        ctx.fillStyle = fuel > 30 ? '#22d3ee' : '#f43f5e';
        ctx.fillRect(18, 44, 120 * (fuel / 100), 10);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`RINGS ${delivered} · ${Math.floor(dist)}m`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = lives <= 1 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText('♥'.repeat(Math.max(0, lives)), W - 18, 32);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#1a3a5c';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Rings: ${delivered} Lives: ${lives}`, 20, 30);
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(90, py); ctx.lineTo(70, py - 8); ctx.lineTo(70, py + 8);
        ctx.closePath(); ctx.fill();
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('SKY COURIER', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Hold space / tap to climb · fly through rings · dodge the birds', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Grounded — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${delivered} rings · Space / Restart` : 'Press P or Pause to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', key);
        window.removeEventListener('keyup', key);
        canvas.removeEventListener('pointerdown', down);
        window.removeEventListener('pointerup', up);
        canvas.removeEventListener('pointerleave', up);
      },
      pause() { paused = !paused; },
      input(action, downFlag) {
        if (downFlag && action === 'jump') {
          if (!started) started = true;
          else if (ended) reset();
          else setHolding(true);
        } else if (!downFlag && action === 'jump') {
          setHolding(false);
        }
      }
    };
  }
};
export default engine;
