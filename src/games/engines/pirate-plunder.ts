import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Pirate Plunder — original GameVerse Studio naval arcade.
   Steer the ship, cannon-blast enemy vessels, collect treasure.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Ship = { x: number; y: number; hp: number; vx: number; vy: number; cool: number; kind: 'enemy' | 'treasure' };
type Ball = { x: number; y: number; vx: number; vy: number; owner: 'player' | 'enemy'; life: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let ship = { x: W / 2, y: H - 70 };
    let enemies: Ship[] = [];
    let balls: Ball[] = [];
    let score = 0, best = bestScore.get('pirate-plunder');
    let lives = 3, wave = 1, spawnT = 1.2, fireCool = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];
    const keys = new Set<string>();

    const reset = () => {
      ship = { x: W / 2, y: H - 70 };
      enemies = []; balls = [];
      score = 0; lives = 3; wave = 1; spawnT = 1.2; fireCool = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0;
      particles = []; floats = []; keys.clear();
      hooks.onScore(0);
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 55 + (i % 4) * 40;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 160) particles.splice(0, particles.length - 160);
    };

    const fire = () => {
      if (fireCool > 0 || ended || paused || !started) return;
      fireCool = 0.22;
      balls.push({ x: ship.x, y: ship.y - 16, vx: 0, vy: -480, owner: 'player', life: 2 });
      audio.beep(480, 0.05, 'square', 0.04, 700);
    };

    const spawn = () => {
      const treasure = Math.random() < 0.22;
      enemies.push({
        x: 50 + Math.random() * (W - 100),
        y: -30,
        hp: treasure ? 1 : 2 + Math.floor(wave / 3),
        vx: (Math.random() - 0.5) * 60,
        vy: treasure ? 80 : 55 + Math.random() * 40 + wave * 6,
        cool: 1 + Math.random(),
        kind: treasure ? 'treasure' : 'enemy'
      });
    };

    const hitPlayer = () => {
      lives--;
      shake = 14;
      burst(ship.x, ship.y, '#f43f5e', 22);
      audio.chord([300, 220, 150], 0.18, 'sawtooth', 0.05);
      if (lives <= 0) {
        ended = true;
        if (score > best) { best = score; bestScore.submit('pirate-plunder', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
      } else hooks.onScore(score);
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
        if (k === ' ' || k === 'f') { fire(); e.preventDefault?.(); }
      } else keys.delete(k);
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      fire();
      const rect = canvas.getBoundingClientRect();
      ship.x = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
    };
    const onMove = (e: PointerEvent) => {
      if (ended || paused || !started) return;
      const rect = canvas.getBoundingClientRect();
      ship.x = Math.max(30, Math.min(W - 30, ((e.clientX - rect.left) * W) / (rect.width || rect.width)));
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        wave = 1 + Math.floor(elapsed / 16);
        shake = Math.max(0, shake - dt * 16);
        fireCool = Math.max(0, fireCool - dt);

        const speed = 280;
        if (keys.has('ArrowLeft') || keys.has('a')) ship.x -= speed * dt;
        if (keys.has('ArrowRight') || keys.has('d')) ship.x += speed * dt;
        ship.x = Math.max(30, Math.min(W - 30, ship.x));

        spawnT -= dt;
        if (spawnT <= 0) {
          spawn();
          if (wave > 2 && Math.random() < 0.3) spawn();
          spawnT = Math.max(0.55, 1.4 - wave * 0.08);
        }

        for (const b of balls) {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.life -= dt;
        }

        for (const en of enemies) {
          en.x += en.vx * dt;
          en.y += en.vy * dt;
          if (en.x < 30 || en.x > W - 30) en.vx *= -1;

          if (en.kind === 'enemy') {
            en.cool -= dt;
            if (en.cool <= 0 && en.y > 20 && en.y < H - 100) {
              en.cool = 1.6 + Math.random();
              balls.push({
                x: en.x, y: en.y + 14,
                vx: (ship.x - en.x) * 0.4,
                vy: 260,
                owner: 'enemy',
                life: 3
              });
            }
          }

          // player ball hits
          for (const b of balls) {
            if (b.owner !== 'player' || b.life <= 0) continue;
            if (Math.hypot(b.x - en.x, b.y - en.y) < 24) {
              b.life = 0;
              en.hp--;
              if (en.hp <= 0) {
                const pts = en.kind === 'treasure' ? 60 : 25;
                score += pts;
                burst(en.x, en.y, en.kind === 'treasure' ? '#fde047' : '#22d3ee', 18);
                audio.beep(en.kind === 'treasure' ? 880 : 420, 0.08, 'triangle', 0.05);
                floats.push({ x: en.x, y: en.y, text: `+${pts}`, life: 0.7, col: '#fde047' });
                hooks.onScore(score);
              } else {
                audio.beep(340, 0.05, 'square', 0.035);
              }
              break;
            }
          }

          // collision with player / reach bottom
          if (Math.hypot(en.x - ship.x, en.y - ship.y) < 30) {
            en.hp = 0;
            hitPlayer();
            if (ended) break;
          }
          if (en.y > H + 30) {
            en.hp = 0;
            if (en.kind === 'enemy') hitPlayer();
            if (ended) break;
          }
        }
        enemies = enemies.filter((en) => en.hp > 0);

        // enemy balls hit player
        for (const b of balls) {
          if (b.owner !== 'enemy' || b.life <= 0) continue;
          if (Math.hypot(b.x - ship.x, b.y - ship.y) < 20) {
            b.life = 0;
            hitPlayer();
            if (ended) break;
          }
        }
        balls = balls.filter((b) => b.life > 0 && b.y > -40 && b.y < H + 40 && b.x > -40 && b.x < W + 40);

        score += Math.floor(dt * 3);
        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 34 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        // ocean
        const og = ctx.createLinearGradient(0, 0, 0, H);
        og.addColorStop(0, '#0c4a6e');
        og.addColorStop(1, '#082f49');
        ctx.fillStyle = og;
        ctx.fillRect(0, 0, W, H);
        // waves
        ctx.strokeStyle = 'rgba(125,211,252,.25)';
        ctx.lineWidth = 2;
        for (let row = 0; row < 6; row++) {
          ctx.beginPath();
          for (let x = 0; x <= W; x += 20) {
            const y = 40 + row * 70 + Math.sin(x * 0.03 + elapsed * 2 + row) * 6;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }

        for (const en of enemies) {
          if (en.kind === 'treasure') {
            ctx.fillStyle = '#b45309';
            ctx.shadowColor = '#f59e0b';
            ctx.shadowBlur = 14;
            ctx.fillRect(en.x - 16, en.y - 12, 32, 24);
            ctx.shadowBlur = 0;
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2;
            ctx.strokeRect(en.x - 16, en.y - 12, 32, 24);
            ctx.fillStyle = '#fde047';
            ctx.font = 'bold 14px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('$', en.x, en.y + 1);
          } else {
            ctx.fillStyle = '#7f1d1d';
            ctx.shadowColor = '#f43f5e';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.moveTo(en.x, en.y + 18);
            ctx.lineTo(en.x - 22, en.y - 8);
            ctx.lineTo(en.x + 22, en.y - 8);
            ctx.closePath();
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(en.x - 2, en.y - 22, 4, 16);
            // hp
            for (let i = 0; i < en.hp; i++) {
              ctx.fillStyle = '#f43f5e';
              ctx.fillRect(en.x - 8 + i * 7, en.y - 28, 5, 4);
            }
          }
        }

        for (const b of balls) {
          ctx.fillStyle = b.owner === 'player' ? '#fde047' : '#f43f5e';
          ctx.shadowColor = ctx.fillStyle as string;
          ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.arc(b.x, b.y, 5, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
        }

        // player ship
        ctx.fillStyle = '#0ea5e9';
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(ship.x, ship.y + 18);
        ctx.lineTo(ship.x - 26, ship.y - 6);
        ctx.lineTo(ship.x + 26, ship.y - 6);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(ship.x - 2, ship.y - 24, 4, 20);
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(ship.x + 2, ship.y - 24);
        ctx.lineTo(ship.x + 16, ship.y - 16);
        ctx.lineTo(ship.x + 2, ship.y - 10);
        ctx.closePath();
        ctx.fill();

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.7);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 17px system-ui, sans-serif';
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
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#082f49';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Lives: ${lives} Wave: ${wave}`, 20, 30);
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(ship.x - 20, ship.y - 8, 40, 24);
        for (const en of enemies) {
          ctx.fillStyle = en.kind === 'treasure' ? '#b45309' : '#7f1d1d';
          ctx.beginPath(); ctx.arc(en.x, en.y, 14, 0, Math.PI * 2); ctx.fill();
        }
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('PIRATE PLUNDER', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Move with A/D or mouse · space to fire · grab $ chests · sink red ships', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Sunk — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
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
        if (action === 'left') ship.x = Math.max(30, ship.x - 40);
        else if (action === 'right') ship.x = Math.min(W - 30, ship.x + 40);
        else if (action === 'jump') fire();
      }
    };
  }
};
export default engine;
