import { setupCanvas, rafLoop, W, H, type EngineModule, type EngineHandle } from '../engine-types';
import { audio, bestScore, rr, glowText, plainText, Particles, overlayPanel, CREDIT } from '../fx';

/* Iron Vanguard — Original Tactical Tank Arena by GameVerse Studio (Ahmed Becetti).
   Command a dual-axis armored hover-tank inside a destructible steel arena:
   ricochet plasma shells (1 wall bounce!), enemy scout/sniper/juggernaut squadrons,
   shield & rapid-fire supply drops, and wave-survival scoring! */

type Wall = { x: number; y: number; w: number; h: number; hp: number };
type Bullet = { x: number; y: number; vx: number; vy: number; friendly: boolean; bounces: number };
type Enemy = { x: number; y: number; vx: number; vy: number; ang: number; hp: number; maxHp: number; cd: number; kind: 0 | 1 | 2 };
type Pickup = { x: number; y: number; kind: 'heal' | 'rapid'; life: number };

const engine: EngineModule = {
  start(canvas, hooks): EngineHandle {
    const ctx = setupCanvas(canvas);
    const P = new Particles();

    let px = W / 2, py = H / 2, bodyAng = 0, turretAng = 0;
    let hp = 100, rapidT = 0, fireCd = 0;
    let wave = 1, score = 0;
    let best = bestScore.get('iron-vanguard');
    let walls: Wall[] = [];
    let bullets: Bullet[] = [];
    let enemies: Enemy[] = [];
    let pickups: Pickup[] = [];
    let paused = false, ended = false;
    let keys = { up: false, down: false, left: false, right: false, fire: false };
    let aimX = W / 2 + 100, aimY = H / 2;

    const buildArena = () => {
      walls = [
        { x: 170, y: 115, w: 95, h: 28, hp: 5 },
        { x: W - 265, y: 115, w: 95, h: 28, hp: 5 },
        { x: 170, y: H - 143, w: 95, h: 28, hp: 5 },
        { x: W - 265, y: H - 143, w: 95, h: 28, hp: 5 },
        { x: W / 2 - 18, y: 175, w: 36, h: 100, hp: 7 }
      ];
    };

    const spawnWave = (w: number) => {
      enemies = [];
      const count = Math.min(9, 2 + w);
      for (let i = 0; i < count; i++) {
        const edge = i % 4;
        const ex = edge === 0 ? 55 : edge === 1 ? W - 55 : 100 + Math.random() * (W - 200);
        const ey = edge === 2 ? 68 : edge === 3 ? H - 48 : 80 + Math.random() * (H - 150);
        const kind: 0 | 1 | 2 = w >= 3 && i === 0 ? 2 : i % 2 === 1 && w >= 2 ? 1 : 0;
        const ehp = kind === 2 ? 4 : kind === 1 ? 2 : 1;
        enemies.push({ x: ex, y: ey, vx: 0, vy: 0, ang: 0, hp: ehp, maxHp: ehp, cd: 0.9 + Math.random() * 1.1, kind });
      }
    };

    const reset = () => {
      px = W / 2 - 90; py = H / 2; bodyAng = 0; turretAng = 0;
      hp = 100; rapidT = 0; fireCd = 0; wave = 1; score = 0;
      paused = false; ended = false;
      bullets = []; pickups = [];
      buildArena();
      spawnWave(1);
      hooks.onScore(0);
    };

    const shoot = (x: number, y: number, ang: number, friendly: boolean, spd = 430) => {
      bullets.push({
        x: x + Math.cos(ang) * 22,
        y: y + Math.sin(ang) * 22,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        friendly,
        bounces: 1
      });
      audio.beep(friendly ? 460 : 240, 0.06, friendly ? 'square' : 'sawtooth', 0.035, friendly ? 190 : 120);
    };

    const circleHitsRect = (cx: number, cy: number, r: number, w: Wall) => {
      const nx = Math.max(w.x, Math.min(cx, w.x + w.w));
      const ny = Math.max(w.y, Math.min(cy, w.y + w.h));
      return Math.hypot(cx - nx, cy - ny) < r;
    };

    const pushOutOfWalls = (cx: number, cy: number, r: number) => {
      let x = Math.max(24 + r, Math.min(W - 24 - r, cx));
      let y = Math.max(52 + r, Math.min(H - 22 - r, cy));
      for (const w of walls) {
        if (circleHitsRect(x, y, r, w)) {
          const midX = w.x + w.w / 2, midY = w.y + w.h / 2;
          const dx = x - midX, dy = y - midY;
          if (Math.abs(dx / w.w) > Math.abs(dy / w.h)) x = dx > 0 ? w.x + w.w + r : w.x - r;
          else y = dy > 0 ? w.y + w.h + r : w.y - r;
        }
      }
      return { x, y };
    };

    const onKey = (e: KeyboardEvent) => {
      audio.unlock();
      const d = e.type === 'keydown';
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keys.left = d; e.preventDefault(); }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keys.right = d; e.preventDefault(); }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { keys.up = d; e.preventDefault(); }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { keys.down = d; e.preventDefault(); }
      if (e.key === ' ') { keys.fire = d; e.preventDefault(); if (d && ended) reset(); }
      if (d && (e.key === 'p' || e.key === 'P')) paused = !paused;
    };

    const updateAim = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      aimX = ((e.clientX - r.left) * W) / (r.width || W);
      aimY = ((e.clientY - r.top) * H) / (r.height || H);
    };

    const onPointerDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      updateAim(e);
      keys.fire = true;
      if (e.pointerType === 'touch') {
        // Move gently toward touch if far from tank
        if (Math.hypot(aimX - px, aimY - py) > 70) {
          keys.up = true;
        }
      }
    };
    const onPointerMove = (e: PointerEvent) => { updateAim(e); };
    const onPointerUp = () => { keys.fire = false; keys.up = false; };

    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);

    reset();

    const loop = rafLoop((dt) => {
      if (!paused && !ended) {
        P.update(dt);
        rapidT = Math.max(0, rapidT - dt);
        fireCd = Math.max(0, fireCd - dt);

        let mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        let my = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
        if (mx || my) {
          const l = Math.hypot(mx, my);
          mx /= l; my /= l;
          bodyAng = Math.atan2(my, mx);
          const pos = pushOutOfWalls(px + mx * 185 * dt, py + my * 185 * dt, 16);
          px = pos.x; py = pos.y;
        }
        turretAng = Math.atan2(aimY - py, aimX - px);

        if (keys.fire && fireCd <= 0) {
          shoot(px, py, turretAng, true, rapidT > 0 ? 520 : 440);
          fireCd = rapidT > 0 ? 0.14 : 0.28;
        }

        // Pickups
        for (const pk of pickups) {
          pk.life -= dt;
          if (Math.hypot(pk.x - px, pk.y - py) < 26) {
            pk.life = 0;
            if (pk.kind === 'heal') hp = Math.min(100, hp + 30);
            else rapidT = 7;
            score += 50; hooks.onScore(score);
            audio.chord([523, 784], 0.12, 'triangle', 0.04);
          }
        }
        pickups = pickups.filter((pk) => pk.life > 0);

        // Enemies AI
        for (const en of enemies) {
          const dx = px - en.x, dy = py - en.y;
          const dist = Math.hypot(dx, dy) || 1;
          en.ang = Math.atan2(dy, dx);
          const spd = en.kind === 2 ? 62 : en.kind === 1 ? 85 : 105;
          if (dist > 135) {
            const pos = pushOutOfWalls(en.x + (dx / dist) * spd * dt, en.y + (dy / dist) * spd * dt, 16);
            en.x = pos.x; en.y = pos.y;
          }
          en.cd -= dt;
          if (en.cd <= 0) {
            shoot(en.x, en.y, en.ang + (Math.random() - 0.5) * 0.16, false, en.kind === 1 ? 390 : 300);
            en.cd = en.kind === 1 ? 1.35 : 1.85;
          }
        }

        // Bullets + Ricochets
        const aliveBullets: Bullet[] = [];
        for (const b of bullets) {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          let dead = false;

          // Arena border ricochet
          if (b.x < 24 || b.x > W - 24) {
            if (b.bounces > 0) { b.vx = -b.vx; b.bounces--; b.x = Math.max(25, Math.min(W - 25, b.x)); P.burst(b.x, b.y, 4, ['#fde047'], 80, 0, 2); }
            else dead = true;
          }
          if (b.y < 52 || b.y > H - 22) {
            if (b.bounces > 0) { b.vy = -b.vy; b.bounces--; b.y = Math.max(53, Math.min(H - 23, b.y)); P.burst(b.x, b.y, 4, ['#fde047'], 80, 0, 2); }
            else dead = true;
          }

          // Destructible steel cover blocks
          for (const w of walls) {
            if (b.x >= w.x && b.x <= w.x + w.w && b.y >= w.y && b.y <= w.y + w.h) {
              w.hp--;
              P.burst(b.x, b.y, 8, ['#94a3b8', '#fde047'], 120, 140, 2.6);
              if (b.bounces > 0) { b.vy = -b.vy; b.bounces--; } else dead = true;
              break;
            }
          }

          if (!dead && b.friendly) {
            for (const en of enemies) {
              if (en.hp > 0 && Math.hypot(en.x - b.x, en.y - b.y) < 19) {
                en.hp--;
                dead = true;
                P.burst(b.x, b.y, 14, ['#fb923c', '#fde047', '#f43f5e'], 180, 80, 3.2);
                if (en.hp <= 0) {
                  const pts = en.kind === 2 ? 250 : en.kind === 1 ? 150 : 100;
                  score += pts;
                  if (score > best) { best = score; bestScore.submit('iron-vanguard', score); }
                  hooks.onScore(score);
                  audio.beep(190, 0.12, 'sawtooth', 0.05, 70);
                  if (Math.random() < 0.28) pickups.push({ x: en.x, y: en.y, kind: Math.random() < 0.5 ? 'heal' : 'rapid', life: 10 });
                } else {
                  audio.beep(340, 0.05, 'triangle', 0.03);
                }
                break;
              }
            }
          } else if (!dead && !b.friendly) {
            if (Math.hypot(px - b.x, py - b.y) < 18) {
              dead = true;
              hp -= 18;
              P.burst(px, py, 14, ['#f43f5e', '#fde047'], 160, 60, 3);
              audio.beep(120, 0.14, 'sawtooth', 0.055, 55);
              if (hp <= 0) {
                hp = 0; ended = true;
                audio.chord([220, 165, 110], 0.26, 'sawtooth', 0.05);
                hooks.onEnd(score);
              }
            }
          }
          if (!dead) aliveBullets.push(b);
        }
        bullets = aliveBullets;
        walls = walls.filter((w) => w.hp > 0);
        enemies = enemies.filter((en) => en.hp > 0);

        if (enemies.length === 0 && !ended) {
          wave++;
          score += 200 * wave;
          if (score > best) { best = score; bestScore.submit('iron-vanguard', score); }
          hooks.onScore(score);
          if (wave % 2 === 1) buildArena();
          spawnWave(wave);
          audio.chord([523, 659, 784], 0.18, 'triangle', 0.045);
        }
      }

      // Render Tactical Steel Arena
      ctx.fillStyle = '#090d1a';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(56,189,248,0.28)';
      ctx.lineWidth = 3;
      rr(ctx, 24, 52, W - 48, H - 74, 10);
      ctx.stroke();

      // HUD
      overlayPanel(ctx, 24, 8, W - 48, 38);
      plainText(ctx, `WAVE ${wave}`, 44, 27, 15, '#38bdf8', 'left', 800);
      plainText(ctx, `SCORE ${score}`, 165, 27, 15, '#fde047', 'left', 800);
      plainText(ctx, `BEST ${best}`, 330, 27, 13, '#94a3b8', 'left', 700);
      if (rapidT > 0) glowText(ctx, 'OVERDRIVE!', 495, 27, 13, '#a855f7', 10);

      plainText(ctx, 'ARMOR', 628, 27, 11, '#10b981', 'right', 800);
      ctx.fillStyle = 'rgba(30,41,59,0.9)';
      rr(ctx, 636, 20, 124, 14, 7); ctx.fill();
      ctx.fillStyle = hp > 35 ? '#10b981' : '#f43f5e';
      rr(ctx, 638, 22, Math.max(0, (hp / 100) * 120), 10, 5); ctx.fill();

      // Destructible Walls
      for (const w of walls) {
        ctx.fillStyle = w.hp > 2 ? '#334155' : '#475569';
        rr(ctx, w.x, w.y, w.w, w.h, 6);
        ctx.fill();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Pickups
      for (const pk of pickups) {
        ctx.save();
        ctx.fillStyle = pk.kind === 'heal' ? '#10b981' : '#a855f7';
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(pk.x, pk.y, 11, 0, Math.PI * 2); ctx.fill();
        plainText(ctx, pk.kind === 'heal' ? '+' : '⚡', pk.x, pk.y, 13, '#fff', 'center', 800);
        ctx.restore();
      }

      const drawTank = (x: number, y: number, bAng: number, tAng: number, hull: string, glow: string) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(bAng);
        ctx.shadowColor = glow;
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#1e293b';
        rr(ctx, -17, -15, 34, 7, 3); ctx.fill();
        rr(ctx, -17, 8, 34, 7, 3); ctx.fill();
        ctx.fillStyle = hull;
        rr(ctx, -14, -11, 28, 22, 5); ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(tAng);
        ctx.fillStyle = glow;
        rr(ctx, 0, -3.5, 22, 7, 3); ctx.fill();
        ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      };

      drawTank(px, py, bodyAng, turretAng, '#0284c7', '#38bdf8');
      for (const en of enemies) {
        const col = en.kind === 2 ? '#9333ea' : en.kind === 1 ? '#ea580c' : '#be123c';
        const gl = en.kind === 2 ? '#d8b4fe' : en.kind === 1 ? '#fdba74' : '#fda4af';
        drawTank(en.x, en.y, en.ang, en.ang, col, gl);
      }

      // Bullets
      for (const b of bullets) {
        ctx.save();
        ctx.fillStyle = b.friendly ? '#38bdf8' : '#fb7185';
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      P.draw(ctx);
      plainText(ctx, CREDIT, W - 26, H - 10, 10, 'rgba(148,163,184,0.55)', 'right', 500);

      if (paused || ended) {
        overlayPanel(ctx, W / 2 - 190, H / 2 - 76, 380, 152);
        glowText(ctx, ended ? 'TANK DESTROYED' : 'PAUSED', W / 2, H / 2 - 22, 27, ended ? '#f43f5e' : '#38bdf8');
        plainText(ctx, ended ? `Wave ${wave} · Score ${score} · Best ${best}` : 'Press P or Pause to resume', W / 2, H / 2 + 12, 15, '#fde047');
        if (ended) plainText(ctx, 'Click / Tap / Space to redeploy', W / 2, H / 2 + 42, 13, '#cbd5e1');
      }
    });

    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('keyup', onKey);
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (action === 'left') keys.left = down;
        if (action === 'right') keys.right = down;
        if (action === 'jump') { keys.up = down; keys.fire = down; }
      }
    };
  }
};

export default engine;
