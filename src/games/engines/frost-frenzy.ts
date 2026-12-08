import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Frost Frenzy — original GameVerse Studio snowball arena.
   Pack and hurl snowballs at charging yetis before they reach the cabin.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Yeti = { x: number; y: number; hp: number; speed: number; stun: number };
type Ball = { x: number; y: number; vx: number; vy: number; life: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    const cabin = { x: W / 2, y: 40, r: 36 };
    let aimX = W / 2, aimY = H - 60;
    let yetis: Yeti[] = [];
    let balls: Ball[] = [];
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let score = 0, best = bestScore.get('frost-frenzy');
    let wave = 1, spawnT = 1, fireCool = 0;
    let cabinHp = 5, packed = 6, packT = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0;
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];
    const keys = new Set<string>();

    const reset = () => {
      aimX = W / 2; aimY = H - 60;
      yetis = []; balls = [];
      score = 0; wave = 1; spawnT = 1; fireCool = 0;
      cabinHp = 5; packed = 6; packT = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0;
      particles = []; floats = []; keys.clear();
      hooks.onScore(0);
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 35;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35, col });
      }
      if (particles.length > 150) particles.splice(0, particles.length - 150);
    };

    const fire = () => {
      if (fireCool > 0 || packed <= 0 || ended || paused || !started) return;
      fireCool = 0.22;
      packed--;
      const ang = Math.atan2(aimY - (H - 50), aimX - W / 2);
      balls.push({
        x: W / 2, y: H - 50,
        vx: Math.cos(ang) * 520,
        vy: Math.sin(ang) * 520,
        life: 1.4
      });
      audio.beep(480, 0.05, 'triangle', 0.04);
    };

    const spawn = () => {
      const edge = (Math.random() * 3) | 0;
      let x = 0, y = 0;
      if (edge === 0) { x = 30; y = H * 0.3 + Math.random() * H * 0.6; }
      else if (edge === 1) { x = W - 30; y = H * 0.3 + Math.random() * H * 0.6; }
      else { x = 40 + Math.random() * (W - 80); y = H - 30; }
      yetis.push({
        x, y,
        hp: 1 + Math.floor(wave / 3),
        speed: 50 + Math.random() * 30 + wave * 8,
        stun: 0
      });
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
    const onMove = (e: PointerEvent) => {
      if (ended || paused) return;
      const rect = canvas.getBoundingClientRect();
      aimX = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      aimY = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      onMove(e);
      fire();
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        wave = 1 + Math.floor(elapsed / 20);
        shake = Math.max(0, shake - dt * 16);
        fireCool = Math.max(0, fireCool - dt);
        packT += dt;
        if (packT > 0.7) {
          packT = 0;
          if (packed < 8) packed++;
        }

        if (keys.has('ArrowLeft') || keys.has('a')) aimX -= 300 * dt;
        if (keys.has('ArrowRight') || keys.has('d')) aimX += 300 * dt;
        if (keys.has('ArrowUp') || keys.has('w')) aimY -= 300 * dt;
        if (keys.has('ArrowDown') || keys.has('s')) aimY += 300 * dt;
        aimX = Math.max(20, Math.min(W - 20, aimX));
        aimY = Math.max(60, Math.min(H - 20, aimY));

        spawnT -= dt;
        if (spawnT <= 0) {
          spawn();
          if (wave > 2 && Math.random() < 0.4) spawn();
          spawnT = Math.max(0.7, 1.8 - wave * 0.1);
        }

        for (const b of balls) {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.life -= dt;
          for (const y of yetis) {
            if (y.hp <= 0 || b.life <= 0) continue;
            if (Math.hypot(b.x - y.x, b.y - y.y) < 26) {
              b.life = 0;
              y.hp--;
              y.stun = 0.35;
              burst(b.x, b.y, '#e0f2fe', 12);
              if (y.hp <= 0) {
                score += 25 + wave * 5;
                burst(y.x, y.y, '#a855f7', 18);
                audio.beep(700, 0.08, 'triangle', 0.05);
                floats.push({ x: y.x, y: y.y, text: `+${25 + wave * 5}`, life: 0.6, col: '#fde047' });
                hooks.onScore(score);
              } else {
                audio.beep(340, 0.05, 'square', 0.035);
              }
            }
          }
        }
        balls = balls.filter((b) => b.life > 0 && b.x > -30 && b.x < W + 30 && b.y > -30 && b.y < H + 30);

        for (const y of yetis) {
          if (y.hp <= 0) continue;
          y.stun = Math.max(0, y.stun - dt);
          if (y.stun <= 0) {
            const ang = Math.atan2(cabin.y - y.y, cabin.x - y.x);
            y.x += Math.cos(ang) * y.speed * dt;
            y.y += Math.sin(ang) * y.speed * dt;
          }
          if (Math.hypot(y.x - cabin.x, y.y - cabin.y) < cabin.r + 18) {
            y.hp = 0;
            cabinHp--;
            shake = 14;
            burst(cabin.x, cabin.y, '#f43f5e', 22);
            audio.chord([300, 220, 150], 0.18, 'sawtooth', 0.05);
            floats.push({ x: cabin.x, y: cabin.y + 40, text: 'CABIN HIT!', life: 0.8, col: '#f43f5e' });
            if (cabinHp <= 0) {
              ended = true;
              if (score > best) { best = score; bestScore.submit('frost-frenzy', score); }
              hooks.onScore(score);
              hooks.onEnd(score);
              break;
            }
          }
        }
        yetis = yetis.filter((y) => y.hp > 0);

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
        // snow field
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#bae6fd');
        bg.addColorStop(1, '#f8fafc');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        // falling snow
        ctx.fillStyle = 'rgba(255,255,255,.9)';
        for (let i = 0; i < 40; i++) {
          const sx = (i * 73 + Math.sin(elapsed + i) * 20) % W;
          const sy = (i * 47 + elapsed * 40) % H;
          ctx.beginPath();
          ctx.arc(sx, sy, 2 + (i % 3), 0, Math.PI * 2);
          ctx.fill();
        }

        // cabin
        ctx.fillStyle = '#78350f';
        ctx.shadowColor = '#92400e';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.roundRect?.(cabin.x - 40, cabin.y - 10, 80, 50, 8);
        ctx.fill();
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.moveTo(cabin.x - 50, cabin.y - 8);
        ctx.lineTo(cabin.x, cabin.y - 48);
        ctx.lineTo(cabin.x + 50, cabin.y - 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.fillRect(cabin.x - 10, cabin.y + 12, 20, 28);
        ctx.shadowBlur = 0;

        for (const y of yetis) {
          ctx.fillStyle = y.stun > 0 ? '#93c5fd' : '#e2e8f0';
          ctx.shadowColor = '#94a3b8';
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.ellipse(y.x, y.y, 18, 24, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          // face
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(y.x - 6, y.y - 8, 3, 0, Math.PI * 2);
          ctx.arc(y.x + 6, y.y - 8, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#f43f5e';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(y.x, y.y, 7, 0.2, Math.PI - 0.2);
          ctx.stroke();
          // hp
          for (let i = 0; i < y.hp; i++) {
            ctx.fillStyle = '#f43f5e';
            ctx.fillRect(y.x - 8 + i * 7, y.y - 32, 5, 4);
          }
        }

        for (const b of balls) {
          ctx.fillStyle = '#f8fafc';
          ctx.shadowColor = '#bae6fd';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        // aim line + player
        ctx.strokeStyle = 'rgba(14,165,233,.5)';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(W / 2, H - 50);
        ctx.lineTo(aimX, aimY);
        ctx.stroke();
        ctx.setLineDash([]);
        // thrower
        ctx.fillStyle = '#0ea5e9';
        ctx.beginPath();
        ctx.roundRect?.(W / 2 - 18, H - 70, 36, 40, 10);
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(W / 2, H - 78, 12, 0, Math.PI * 2);
        ctx.fill();
        // packed balls
        for (let i = 0; i < packed; i++) {
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(W / 2 - 30 + i * 10, H - 20, 5, 0, Math.PI * 2);
          ctx.fill();
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.35);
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

        ctx.fillStyle = '#0f172a';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#64748b';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`WAVE ${wave} · SNOW ${packed}/8`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = cabinHp <= 2 ? '#f43f5e' : '#0f172a';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText('🏠'.repeat(Math.max(0, cabinHp)), W - 18, 32);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(15,23,42,.45)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#0f172a';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Cabin: ${cabinHp} Snow: ${packed}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('FROST FRENZY', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Aim with mouse · click / space to throw · stop yetis before they smash the cabin', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Cabin Down — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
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
        if (action === 'left') aimX = Math.max(20, aimX - 40);
        else if (action === 'right') aimX = Math.min(W - 20, aimX + 40);
        else if (action === 'jump') fire();
      }
    };
  }
};
export default engine;
