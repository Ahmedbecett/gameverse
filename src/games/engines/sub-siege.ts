import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Sub Siege — original GameVerse Studio deep-sea shooter.
   Pilot the sub, torpedo mines and squid drones, rescue divers.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Foe = { x: number; y: number; hp: number; kind: 'mine' | 'squid' | 'diver'; vx: number; vy: number; t: number };
type Torpedo = { x: number; y: number; vx: number; vy: number; life: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let sx = W / 2, sy = H / 2;
    let foes: Foe[] = [];
    let torps: Torpedo[] = [];
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let score = 0, best = bestScore.get('sub-siege');
    let lives = 3, wave = 1, spawnT = 1.2, fireCool = 0;
    let rescued = 0, depth = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, invuln = 0;
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];
    const keys = new Set<string>();

    const reset = () => {
      sx = W / 2; sy = H / 2;
      foes = []; torps = [];
      score = 0; lives = 3; wave = 1; spawnT = 1.2; fireCool = 0;
      rescued = 0; depth = 0;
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
      if (particles.length > 160) particles.splice(0, particles.length - 160);
    };

    const fire = () => {
      if (fireCool > 0 || ended || paused || !started) return;
      fireCool = 0.28;
      torps.push({ x: sx + 22, y: sy, vx: 480, vy: 0, life: 1.6 });
      audio.beep(420, 0.06, 'square', 0.04, 620);
    };

    const spawn = () => {
      const roll = Math.random();
      const kind: Foe['kind'] = roll < 0.4 ? 'mine' : roll < 0.75 ? 'squid' : 'diver';
      foes.push({
        x: kind === 'diver' ? 40 + Math.random() * (W - 80) : -30,
        y: 50 + Math.random() * (H - 100),
        hp: kind === 'mine' ? 1 : kind === 'squid' ? 2 : 1,
        kind,
        vx: kind === 'diver' ? 0 : 70 + Math.random() * 50 + wave * 8,
        vy: kind === 'mine' ? Math.sin(elapsed) * 20 : 0,
        t: 0
      });
    };

    const hurt = () => {
      if (invuln > 0) return;
      lives--;
      invuln = 1.2;
      shake = 14;
      burst(sx, sy, '#f43f5e', 22);
      audio.chord([300, 220, 150], 0.18, 'sawtooth', 0.05);
      if (lives <= 0) {
        ended = true;
        if (score > best) { best = score; bestScore.submit('sub-siege', score); }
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
      sx = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      sy = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
    };
    const onMove = (e: PointerEvent) => {
      if (ended || paused || !started) return;
      const rect = canvas.getBoundingClientRect();
      sx = Math.max(30, Math.min(W - 30, ((e.clientX - rect.left) * W) / (rect.width || rect.width)));
      sy = Math.max(30, Math.min(H - 30, ((e.clientY - rect.top) * H) / (rect.height || rect.height)));
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        wave = 1 + Math.floor(elapsed / 18);
        depth += dt * 12;
        shake = Math.max(0, shake - dt * 16);
        invuln = Math.max(0, invuln - dt);
        fireCool = Math.max(0, fireCool - dt);

        const speed = 260;
        if (keys.has('ArrowLeft') || keys.has('a')) sx -= speed * dt;
        if (keys.has('ArrowRight') || keys.has('d')) sx += speed * dt;
        if (keys.has('ArrowUp') || keys.has('w')) sy -= speed * dt;
        if (keys.has('ArrowDown') || keys.has('s')) sy += speed * dt;
        sx = Math.max(30, Math.min(W - 30, sx));
        sy = Math.max(30, Math.min(H - 30, sy));

        spawnT -= dt;
        if (spawnT <= 0) {
          spawn();
          if (wave > 2 && Math.random() < 0.35) spawn();
          spawnT = Math.max(0.7, 1.6 - wave * 0.08);
        }

        for (const t of torps) {
          t.x += t.vx * dt;
          t.y += t.vy * dt;
          t.life -= dt;
        }

        for (const f of foes) {
          f.t += dt;
          if (f.kind === 'mine') {
            f.x += f.vx * dt;
            f.y += Math.sin(f.t * 2) * 40 * dt;
          } else if (f.kind === 'squid') {
            f.x += f.vx * dt;
            f.y += Math.sin(f.t * 3) * 50 * dt;
            // occasionally lob a bubble
            if (f.t % 1.4 < dt) {
              torps.push({ x: f.x, y: f.y, vx: -220, vy: (sy - f.y) * 0.3, life: 2.5 });
            }
          } else {
            // diver drifts slowly, must be touched gently to rescue
            f.x += Math.sin(f.t) * 30 * dt;
            f.y += Math.cos(f.t * 0.7) * 25 * dt;
          }

          // torpedo hits
          for (const t of torps) {
            if (t.life <= 0 || f.hp <= 0) continue;
            if (f.kind === 'diver') continue; // don't shoot divers
            if (Math.hypot(t.x - f.x, t.y - f.y) < 24) {
              t.life = 0;
              f.hp--;
              if (f.hp <= 0) {
                score += f.kind === 'mine' ? 20 : 35;
                burst(f.x, f.y, f.kind === 'mine' ? '#f59e0b' : '#a855f7', 16);
                audio.beep(f.kind === 'mine' ? 380 : 480, 0.08, 'triangle', 0.05);
                floats.push({ x: f.x, y: f.y, text: `+${f.kind === 'mine' ? 20 : 35}`, life: 0.6, col: '#fde047' });
                hooks.onScore(score);
              } else {
                audio.beep(300, 0.05, 'square', 0.035);
              }
            }
          }

          // collision with sub
          if (f.hp > 0 && Math.hypot(f.x - sx, f.y - sy) < 30) {
            if (f.kind === 'diver') {
              f.hp = 0;
              rescued++;
              score += 80;
              burst(f.x, f.y, '#34d399', 14);
              audio.chord([659, 784, 988], 0.1, 'triangle', 0.05);
              floats.push({ x: f.x, y: f.y, text: 'RESCUED +80', life: 0.8, col: '#34d399' });
              hooks.onScore(score);
            } else {
              f.hp = 0;
              hurt();
              if (ended) break;
            }
          }
          if (f.x < -50) {
            f.hp = 0;
            if (f.kind === 'squid' || f.kind === 'mine') {
              // escaped mines cost nothing; divers escaping cost a life chance
            }
          }
          if (f.kind === 'diver' && f.t > 14) {
            f.hp = 0; // swam away
          }
        }
        foes = foes.filter((f) => f.hp > 0 && f.x > -60 && f.x < W + 60 && f.y > -40 && f.y < H + 40);
        torps = torps.filter((t) => t.life > 0 && t.x > -40 && t.x < W + 40 && t.y > -40 && t.y < H + 40);

        score += Math.floor(dt * 2);
        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 32 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const og = ctx.createLinearGradient(0, 0, 0, H);
        og.addColorStop(0, '#0c4a6e');
        og.addColorStop(0.5, '#082f49');
        og.addColorStop(1, '#020617');
        ctx.fillStyle = og;
        ctx.fillRect(0, 0, W, H);
        // caustics
        ctx.strokeStyle = 'rgba(125,211,252,.15)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          for (let x = 0; x <= W; x += 24) {
            const y = 30 + i * 90 + Math.sin(x * 0.03 + elapsed * 1.5 + i) * 8;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }

        for (const f of foes) {
          if (f.kind === 'mine') {
            ctx.fillStyle = '#f59e0b';
            ctx.shadowColor = '#fbbf24';
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.arc(f.x, f.y, 14, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 2;
            for (let i = 0; i < 8; i++) {
              const a = (i / 8) * Math.PI * 2;
              ctx.beginPath();
              ctx.moveTo(f.x + Math.cos(a) * 14, f.y + Math.sin(a) * 14);
              ctx.lineTo(f.x + Math.cos(a) * 20, f.y + Math.sin(a) * 20);
              ctx.stroke();
            }
          } else if (f.kind === 'squid') {
            ctx.fillStyle = '#a855f7';
            ctx.shadowColor = '#c084fc';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.ellipse(f.x, f.y, 16, 12, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = '#c084fc';
            ctx.lineWidth = 3;
            for (let i = 0; i < 4; i++) {
              ctx.beginPath();
              ctx.moveTo(f.x - 10 + i * 7, f.y + 8);
              ctx.quadraticCurveTo(f.x - 14 + i * 7, f.y + 22 + Math.sin(f.t * 4 + i) * 5, f.x - 12 + i * 7, f.y + 30);
              ctx.stroke();
            }
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.arc(f.x - 5, f.y - 3, 3, 0, Math.PI * 2); ctx.arc(f.x + 5, f.y - 3, 3, 0, Math.PI * 2); ctx.fill();
          } else {
            // diver
            ctx.fillStyle = '#22d3ee';
            ctx.shadowColor = '#67e8f9';
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.roundRect?.(f.x - 10, f.y - 14, 20, 28, 8);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#fde68a';
            ctx.beginPath(); ctx.arc(f.x, f.y - 14, 8, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(f.x - 5, f.y - 17, 10, 4);
            // bubble hint
            ctx.fillStyle = 'rgba(226,232,240,.7)';
            ctx.beginPath(); ctx.arc(f.x + 14, f.y - 20, 3, 0, Math.PI * 2); ctx.fill();
          }
        }

        for (const t of torps) {
          ctx.fillStyle = t.vx > 0 ? '#fde047' : '#f43f5e';
          ctx.shadowColor = ctx.fillStyle as string;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.ellipse(t.x, t.y, 8, 4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        // sub
        if (invuln <= 0 || Math.floor(elapsed * 12) % 2 === 0) {
          ctx.fillStyle = '#f59e0b';
          ctx.shadowColor = '#fbbf24';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.ellipse(sx, sy, 26, 14, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          // conning tower
          ctx.fillStyle = '#b45309';
          ctx.beginPath();
          ctx.roundRect?.(sx - 6, sy - 22, 14, 14, 4);
          ctx.fill();
          // window
          ctx.fillStyle = '#67e8f9';
          ctx.beginPath();
          ctx.arc(sx + 8, sy - 1, 5, 0, Math.PI * 2);
          ctx.fill();
          // prop
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 3;
          const spin = Math.sin(elapsed * 20) * 8;
          ctx.beginPath();
          ctx.moveTo(sx - 26, sy - 8 + spin * 0.3);
          ctx.lineTo(sx - 26, sy + 8 - spin * 0.3);
          ctx.stroke();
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
          ctx.font = 'bold 15px system-ui, sans-serif';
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
        ctx.fillText(`WAVE ${wave} · ${Math.floor(depth)}m · RESCUED ${rescued}`, W / 2, 32);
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
        ctx.fillText(`Score: ${score} Lives: ${lives} Rescued: ${rescued}`, 20, 30);
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath(); ctx.ellipse(sx, sy, 24, 12, 0, 0, Math.PI * 2); ctx.fill();
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('SUB SIEGE', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('WASD / mouse to pilot · space to torpedo · touch divers to rescue · avoid mines', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Hull Breach — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${rescued} rescued · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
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
        if (action === 'left') sx = Math.max(30, sx - 36);
        else if (action === 'right') sx = Math.min(W - 30, sx + 36);
        else if (action === 'jump') fire();
      }
    };
  }
};
export default engine;
