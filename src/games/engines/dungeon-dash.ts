import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Dungeon Dash — original GameVerse Studio roguelite room dash.
   Clear each room of slimes, grab the key, reach the stairs.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Mob = { x: number; y: number; hp: number; speed: number; t: number; kind: 'slime' | 'bat' };
type Room = { mobs: Mob[]; keyX: number; keyY: number; hasKey: boolean; cleared: boolean };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    const PAD = 30;
    const FIELD = { x: PAD, y: 50, w: W - PAD * 2, h: H - 90 };
    const stairs = { x: FIELD.x + FIELD.w - 50, y: FIELD.y + FIELD.h - 50, r: 28 };

    let px = FIELD.x + 50, py = FIELD.y + FIELD.h / 2;
    let room: Room = { mobs: [], keyX: 0, keyY: 0, hasKey: false, cleared: false };
    let score = 0, best = bestScore.get('dungeon-dash');
    let level = 1, swordCool = 0, iFrames = 0;
    let hearts = 3;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, transition = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];
    const keys = new Set<string>();

    const buildRoom = (lv: number) => {
      const n = 3 + Math.min(6, lv);
      room.mobs = [];
      for (let i = 0; i < n; i++) {
        const kind: Mob['kind'] = Math.random() < 0.65 ? 'slime' : 'bat';
        room.mobs.push({
          x: FIELD.x + 80 + Math.random() * (FIELD.w - 140),
          y: FIELD.y + 40 + Math.random() * (FIELD.h - 80),
          hp: kind === 'slime' ? 2 : 1,
          speed: kind === 'slime' ? 50 + lv * 6 : 90 + lv * 8,
          t: Math.random() * 10,
          kind
        });
      }
      room.keyX = FIELD.x + FIELD.w * 0.3 + Math.random() * FIELD.w * 0.3;
      room.keyY = FIELD.y + FIELD.h * 0.3 + Math.random() * FIELD.h * 0.3;
      room.hasKey = false;
      room.cleared = false;
      px = FIELD.x + 50;
      py = FIELD.y + FIELD.h / 2;
    };

    const reset = () => {
      level = 1; score = 0; hearts = 3;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0; transition = 0;
      particles = []; floats = []; keys.clear();
      buildRoom(1);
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

    const attack = () => {
      if (ended || paused || !started || swordCool > 0) return;
      swordCool = 0.35;
      audio.beep(560, 0.05, 'square', 0.04, 780);
      // hit nearby mobs in facing arc (simple radius)
      for (const m of room.mobs) {
        if (m.hp <= 0) continue;
        if (Math.hypot(m.x - px, m.y - py) < 56) {
          m.hp--;
          burst(m.x, m.y, '#fde047', 10);
          if (m.hp <= 0) {
            score += m.kind === 'slime' ? 20 : 30;
            audio.beep(720, 0.07, 'triangle', 0.05);
            floats.push({ x: m.x, y: m.y, text: `+${m.kind === 'slime' ? 20 : 30}`, life: 0.6, col: '#fde047' });
            hooks.onScore(score);
          } else {
            audio.beep(300, 0.05, 'square', 0.035);
          }
        }
      }
      room.mobs = room.mobs.filter((m) => m.hp > 0);
      if (!room.mobs.length) {
        room.cleared = true;
        audio.chord([523, 659], 0.1, 'triangle', 0.045);
        floats.push({ x: FIELD.x + FIELD.w / 2, y: FIELD.y + 30, text: 'ROOM CLEAR — GET KEY', life: 1, col: '#34d399' });
      }
    };

    const hurt = () => {
      if (iFrames > 0) return;
      hearts--;
      iFrames = 1;
      shake = 12;
      burst(px, py, '#f43f5e', 16);
      audio.chord([300, 220, 150], 0.14, 'sawtooth', 0.05);
      // knockback
      px = FIELD.x + 50;
      py = FIELD.y + FIELD.h / 2;
      if (hearts <= 0) {
        ended = true;
        if (score > best) { best = score; bestScore.submit('dungeon-dash', score); }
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
        if (k === ' ' || k === 'f') { attack(); e.preventDefault?.(); }
      } else keys.delete(k);
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      attack();
      const rect = canvas.getBoundingClientRect();
      const tx = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const ty = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      // step toward click
      const ang = Math.atan2(ty - py, tx - px);
      px = Math.max(FIELD.x + 12, Math.min(FIELD.x + FIELD.w - 12, px + Math.cos(ang) * 36));
      py = Math.max(FIELD.y + 12, Math.min(FIELD.y + FIELD.h - 12, py + Math.sin(ang) * 36));
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    canvas.addEventListener('pointerdown', onDown);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        iFrames = Math.max(0, iFrames - dt);
        swordCool = Math.max(0, swordCool - dt);
        transition = Math.max(0, transition - dt);

        const speed = 240;
        let mx = 0, my = 0;
        if (keys.has('ArrowLeft') || keys.has('a')) mx -= 1;
        if (keys.has('ArrowRight') || keys.has('d')) mx += 1;
        if (keys.has('ArrowUp') || keys.has('w')) my -= 1;
        if (keys.has('ArrowDown') || keys.has('s')) my += 1;
        if (mx || my) {
          const len = Math.hypot(mx, my);
          px = Math.max(FIELD.x + 12, Math.min(FIELD.x + FIELD.w - 12, px + (mx / len) * speed * dt));
          py = Math.max(FIELD.y + 12, Math.min(FIELD.y + FIELD.h - 12, py + (my / len) * speed * dt));
        }

        // mobs AI
        for (const m of room.mobs) {
          m.t += dt;
          if (m.kind === 'slime') {
            const ang = Math.atan2(py - m.y, px - m.x);
            m.x += Math.cos(ang) * m.speed * dt;
            m.y += Math.sin(ang) * m.speed * dt;
          } else {
            // sine-strafing approach
            const ang = Math.atan2(py - m.y, px - m.x);
            m.x += (Math.cos(ang) + Math.cos(m.t * 4) * 0.6) * m.speed * dt;
            m.y += (Math.sin(ang) + Math.sin(m.t * 4) * 0.6) * m.speed * dt;
          }
          m.x = Math.max(FIELD.x + 10, Math.min(FIELD.x + FIELD.w - 10, m.x));
          m.y = Math.max(FIELD.y + 10, Math.min(FIELD.y + FIELD.h - 10, m.y));
          if (Math.hypot(m.x - px, m.y - py) < 24) hurt();
          if (ended) break;
        }

        // key pickup
        if (!room.hasKey && room.cleared && Math.hypot(room.keyX - px, room.keyY - py) < 26) {
          room.hasKey = true;
          score += 50;
          burst(room.keyX, room.keyY, '#fde047', 14);
          audio.beep(880, 0.08, 'triangle', 0.05);
          floats.push({ x: room.keyX, y: room.keyY, text: 'KEY +50', life: 0.7, col: '#fde047' });
          hooks.onScore(score);
        }

        // stairs
        if (room.hasKey && Math.hypot(stairs.x - px, stairs.y - py) < stairs.r + 10) {
          score += 120 + level * 30;
          audio.chord([523, 659, 784, 1047], 0.14, 'triangle', 0.05);
          if (level >= 8) {
            ended = true;
            if (score > best) { best = score; bestScore.submit('dungeon-dash', score); }
            hooks.onScore(score);
            hooks.onEnd(score);
          } else {
            level++;
            transition = 0.4;
            buildRoom(level);
            hooks.onScore(score);
          }
        }

        hooks.onScore(score);
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 30 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        ctx.fillStyle = '#0c0a09';
        ctx.fillRect(0, 0, W, H);

        // room floor
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(FIELD.x, FIELD.y, FIELD.w, FIELD.h);
        ctx.strokeStyle = '#44403c';
        ctx.lineWidth = 4;
        ctx.strokeRect(FIELD.x, FIELD.y, FIELD.w, FIELD.h);
        // tiles
        ctx.strokeStyle = 'rgba(120,113,108,.35)';
        ctx.lineWidth = 1;
        for (let x = FIELD.x; x < FIELD.x + FIELD.w; x += 40) {
          ctx.beginPath(); ctx.moveTo(x, FIELD.y); ctx.lineTo(x, FIELD.y + FIELD.h); ctx.stroke();
        }
        for (let y = FIELD.y; y < FIELD.y + FIELD.h; y += 40) {
          ctx.beginPath(); ctx.moveTo(FIELD.x, y); ctx.lineTo(FIELD.x + FIELD.w, y); ctx.stroke();
        }

        // stairs
        ctx.fillStyle = room.hasKey ? '#34d399' : '#57534e';
        ctx.shadowColor = room.hasKey ? '#34d399' : 'transparent';
        ctx.shadowBlur = room.hasKey ? 16 : 0;
        ctx.beginPath();
        ctx.roundRect?.(stairs.x - 24, stairs.y - 24, 48, 48, 8);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#0c0a09';
        ctx.font = 'bold 16px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(' stairs ', stairs.x, stairs.y);

        // key
        if (!room.hasKey && room.cleared) {
          ctx.fillStyle = '#fde047';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.arc(room.keyX, room.keyY - 4, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(room.keyX - 3, room.keyY + 4, 6, 14);
          ctx.fillRect(room.keyX + 3, room.keyY + 10, 8, 4);
          ctx.shadowBlur = 0;
        }

        for (const m of room.mobs) {
          if (m.kind === 'slime') {
            ctx.fillStyle = '#22c55e';
            ctx.shadowColor = '#4ade80';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.ellipse(m.x, m.y, 16, 12 + Math.sin(m.t * 6) * 2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#052e16';
            ctx.beginPath();
            ctx.arc(m.x - 5, m.y - 3, 3, 0, Math.PI * 2);
            ctx.arc(m.x + 5, m.y - 3, 3, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = '#a855f7';
            ctx.shadowColor = '#c084fc';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.moveTo(m.x, m.y - 10);
            ctx.quadraticCurveTo(m.x - 18, m.y - 4, m.x - 12, m.y + 8);
            ctx.lineTo(m.x, m.y + 4);
            ctx.lineTo(m.x + 12, m.y + 8);
            ctx.quadraticCurveTo(m.x + 18, m.y - 4, m.x, m.y - 10);
            ctx.fill();
            ctx.shadowBlur = 0;
          }
          if (m.hp > 1) {
            ctx.fillStyle = '#f43f5e';
            ctx.fillRect(m.x - 8, m.y - 20, 16 * (m.hp / 2), 3);
          }
        }

        // player
        if (iFrames <= 0 || Math.floor(elapsed * 14) % 2 === 0) {
          ctx.fillStyle = '#22d3ee';
          ctx.shadowColor = '#67e8f9';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(px, py, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          // sword swing visual
          if (swordCool > 0.15) {
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(px, py, 36, -0.8, 0.8);
            ctx.stroke();
          }
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(px - 4, py - 3, 3, 0, Math.PI * 2);
          ctx.arc(px + 4, py - 3, 3, 0, Math.PI * 2);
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

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`ROOM ${level}/8 · ${room.cleared ? (room.hasKey ? 'STAIRS!' : 'GET KEY') : `${room.mobs.length} LEFT`}`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = hearts <= 1 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText('♥'.repeat(Math.max(0, hearts)), W - 18, 32);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);

        if (transition > 0) {
          ctx.globalAlpha = transition / 0.4;
          ctx.fillStyle = '#0c0a09';
          ctx.fillRect(0, 0, W, H);
          ctx.globalAlpha = 1;
        }
        ctx.restore();
      } else {
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Hearts: ${hearts} Room: ${level}`, 20, 30);
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath(); ctx.arc(px, py, 14, 0, Math.PI * 2); ctx.fill();
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.75)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('DUNGEON DASH', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('WASD to move · space/click to sword · clear room → key → stairs · 8 rooms', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.78)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Delve Over — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `Room ${level} · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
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
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (!started) { if (action === 'jump') started = true; return; }
        if (ended) { if (action === 'jump') reset(); return; }
        if (action === 'left') px = Math.max(FIELD.x + 12, px - 32);
        else if (action === 'right') px = Math.min(FIELD.x + FIELD.w - 12, px + 32);
        else if (action === 'jump') attack();
      }
    };
  }
};
export default engine;
