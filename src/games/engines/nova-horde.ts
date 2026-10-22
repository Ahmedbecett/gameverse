import { setupCanvas, W, H, rafLoop, type EngineModule, type EngineHandle } from '../engine-types';
import { audio, bestScore, rr, glowText, plainText, Particles, seeded, overlayPanel, CREDIT } from '../fx';

/* Nova Horde — original bullet-heaven survivor by GameVerse Studio (Ahmed Becetti).
   You never shoot manually: your rig auto-fires at the nearest hostile while you
   dodge. Kills drop shards; shards fill the XP ring; every level pauses the horde
   and offers three real upgrades (extra bolt, orbit blades, nova pulse, haste,
   magnet, overcharge). Three hostile breeds escalate for five minutes, then the
   Void Elite hunts you. Move with WASD/arrows or drag on touch. All art/sound by code. */

const KEY = 'nova-horde';
const RUN_SECONDS = 300;

type Enemy = { x: number; y: number; hp: number; max: number; sp: number; r: number; kind: 0 | 1 | 2 | 3; hit: number };
type Gem = { x: number; y: number; v: number };
type Upgrade = { id: string; name: string; desc: string; apply: () => void };

const engine: EngineModule = {
  start(canvas, hooks): EngineHandle {
    const ctx = setupCanvas(canvas);
    const P = new Particles();
    const rnd = seeded(4242);
    const stars = Array.from({ length: 70 }, () => ({ x: rnd() * W, y: rnd() * H, r: 0.6 + rnd() * 1.6, tw: rnd() * 6.28 }));

    let mode: 'title' | 'play' | 'levelup' | 'dead' | 'won' = 'title';
    let paused = false, ended = false;
    let t = 0, score = 0, kills = 0, level = 1, xp = 0, xpNeed = 6;
    let px = W / 2, py = H / 2, hp = 100, hurt = 0;
    let bolts = 1, blades = 0, novaCd = 0, novaMax = 0, mag = 70, dmg = 10, spd = 175, fireCd = 0, fireMax = 0.85;
    let bladeAng = 0;
    let enemies: Enemy[] = [], gems: Gem[] = [], shots: { x: number; y: number; vx: number; vy: number; d: number }[] = [], novas: { r: number; a: number }[] = [];
    let choices: Upgrade[] = [];
    let spawnCd = 0, eliteOut = false;
    let touch: { x: number; y: number } | null = null;
    const keys = new Set<string>();
    const best = bestScore.get(KEY);

    const credit = () => plainText(ctx, CREDIT, W - 12, H - 10, 10, 'rgba(148,163,184,.7)', 'right', 500);

    const pool = (): Upgrade[] => [
      { id: 'bolt', name: 'SPLIT BOLT', desc: '+1 auto bolt per volley', apply: () => { bolts += 1; } },
      { id: 'blade', name: 'ORBIT BLADE', desc: blades ? '+1 orbiting blade' : 'Gain an orbiting blade', apply: () => { blades += 1; } },
      { id: 'nova', name: 'NOVA PULSE', desc: novaMax ? 'Nova cycles faster' : 'Periodic nova knocks back', apply: () => { novaMax = novaMax ? Math.max(2, novaMax - 1) : 5; } },
      { id: 'haste', name: 'THRUSTERS', desc: '+12% move speed', apply: () => { spd *= 1.12; } },
      { id: 'magnet', name: 'SHARD MAGNET', desc: '+45% pickup range', apply: () => { mag *= 1.45; } },
      { id: 'over', name: 'OVERCHARGE', desc: '+25% weapon damage', apply: () => { dmg *= 1.25; } }
    ];

    function reset() {
      mode = 'play'; ended = false; paused = false;
      t = 0; score = 0; kills = 0; level = 1; xp = 0; xpNeed = 6;
      px = W / 2; py = H / 2; hp = 100; hurt = 0;
      bolts = 1; blades = 0; novaCd = 0; novaMax = 0; mag = 70; dmg = 10; spd = 175; fireCd = 0; fireMax = 0.85;
      enemies = []; gems = []; shots = []; novas = []; choices = []; spawnCd = 0.5; eliteOut = false;
      hooks.onScore(0);
    }

    function spawn() {
      const side = Math.floor(rnd() * 4);
      const m = 26;
      const x = side === 0 ? -m : side === 1 ? W + m : rnd() * W;
      const y = side === 2 ? -m : side === 3 ? H + m : rnd() * H;
      const roll = rnd();
      const tier = t > 150 ? 2 : t > 60 ? 1 : 0;
      const kind: 0 | 1 | 2 = roll < 0.62 - tier * 0.12 ? 0 : roll < 0.9 ? 1 : 2;
      const base = kind === 0 ? { hp: 18 + t * 0.55, sp: 52 + t * 0.12, r: 11 } : kind === 1 ? { hp: 10 + t * 0.35, sp: 92 + t * 0.14, r: 8 } : { hp: 60 + t * 1.5, sp: 34, r: 16 };
      enemies.push({ x, y, hp: base.hp, max: base.hp, sp: base.sp, r: base.r, kind, hit: 0 });
    }

    function levelUp() {
      mode = 'levelup';
      const p = pool();
      choices = [];
      while (choices.length < 3 && p.length) choices.push(p.splice(Math.floor(rnd() * p.length), 1)[0]);
      audio.beep(520, 0.12, 'square', 0.05);
    }

    function nearest(): Enemy | null {
      let b: Enemy | null = null, bd = 1e9;
      for (const e of enemies) {
        const d = (e.x - px) ** 2 + (e.y - py) ** 2;
        if (d < bd) { bd = d; b = e; }
      }
      return b;
    }

    function kill(i: number) {
      const e = enemies[i];
      kills += 1;
      score += e.kind === 2 ? 40 : e.kind === 1 ? 15 : 10;
      if (e.kind === 3) score += 500;
      P.burst(e.x, e.y, e.kind === 2 ? 16 : 9, ['#f472b6', '#fbbf24', '#ffffff']);
      gems.push({ x: e.x, y: e.y, v: e.kind === 2 ? 3 : 1 });
      audio.beep(180 + rnd() * 60, 0.06, 'sawtooth', 0.03);
      enemies.splice(i, 1);
      hooks.onScore(Math.round(score));
    }

    function update(dt: number) {
      t += dt;
      let dx = 0, dy = 0;
      if (keys.has('left')) dx -= 1;
      if (keys.has('right')) dx += 1;
      if (keys.has('up')) dy -= 1;
      if (keys.has('down')) dy += 1;
      if (touch) {
        const tx = touch.x - px, ty = touch.y - py;
        const d = Math.hypot(tx, ty);
        if (d > 8) { dx = tx / d; dy = ty / d; }
      }
      const dl = Math.hypot(dx, dy) || 1;
      px = Math.max(14, Math.min(W - 14, px + (dx / dl) * spd * dt));
      py = Math.max(14, Math.min(H - 14, py + (dy / dl) * spd * dt));

      spawnCd -= dt;
      const rate = Math.max(0.16, 0.95 - t * 0.0026);
      if (spawnCd <= 0) { spawn(); if (t > 90) spawn(); spawnCd = rate; }
      if (t >= RUN_SECONDS - 45 && !eliteOut) {
        eliteOut = true;
        enemies.push({ x: -30, y: H / 2, hp: 900, max: 900, sp: 46, r: 24, kind: 3, hit: 0 });
      }
      if (t >= RUN_SECONDS) { mode = 'won'; ended = true; score += 800 + Math.round(hp) * 5; bestScore.submit(KEY, Math.round(score)); hooks.onEnd(Math.round(score)); return; }

      fireCd -= dt;
      const tgt = nearest();
      if (tgt && fireCd <= 0) {
        const a0 = Math.atan2(tgt.y - py, tgt.x - px);
        for (let i = 0; i < bolts; i++) {
          const a = a0 + (i - (bolts - 1) / 2) * 0.16;
          shots.push({ x: px, y: py, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, d: dmg });
        }
        fireCd = fireMax;
        audio.beep(760, 0.03, 'square', 0.015);
      }
      bladeAng += dt * 3.1;
      if (novaMax) {
        novaCd -= dt;
        if (novaCd <= 0) { novas.push({ r: 10, a: 1 }); novaCd = novaMax; }
      }
      for (let i = novas.length - 1; i >= 0; i--) {
        const n = novas[i];
        n.r += 320 * dt; n.a -= dt * 1.4;
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          const d = Math.hypot(e.x - px, e.y - py);
          if (d < n.r + e.r) {
            e.hp -= dmg * 0.9; e.hit = 0.1;
            const a = Math.atan2(e.y - py, e.x - px);
            e.x += Math.cos(a) * 46; e.y += Math.sin(a) * 46;
            if (e.hp <= 0) kill(j);
          }
        }
        if (n.a <= 0 || n.r > 520) novas.splice(i, 1);
      }
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i];
        s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.x < -20 || s.x > W + 20 || s.y < -20 || s.y > H + 20) { shots.splice(i, 1); continue; }
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          if ((e.x - s.x) ** 2 + (e.y - s.y) ** 2 < (e.r + 4) ** 2) {
            e.hp -= s.d; e.hit = 0.1;
            shots.splice(i, 1);
            if (e.hp <= 0) kill(j);
            break;
          }
        }
      }
      for (let b = 0; b < blades; b++) {
        const a = bladeAng + (b * Math.PI * 2) / blades;
        const bx = px + Math.cos(a) * 46, by = py + Math.sin(a) * 46;
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          if ((e.x - bx) ** 2 + (e.y - by) ** 2 < (e.r + 7) ** 2 && e.hit <= 0) {
            e.hp -= dmg * 0.7; e.hit = 0.35;
            if (e.hp <= 0) kill(j);
          }
        }
      }
      hurt = Math.max(0, hurt - dt);
      for (let j = enemies.length - 1; j >= 0; j--) {
        const e = enemies[j];
        e.hit = Math.max(0, e.hit - dt);
        const a = Math.atan2(py - e.y, px - e.x);
        e.x += Math.cos(a) * e.sp * dt;
        e.y += Math.sin(a) * e.sp * dt;
        if ((e.x - px) ** 2 + (e.y - py) ** 2 < (e.r + 10) ** 2 && hurt <= 0) {
          hp -= e.kind === 3 ? 26 : e.kind === 2 ? 16 : 9;
          hurt = 0.7;
          P.burst(px, py, 10, ['#f87171', '#fecaca']);
          audio.beep(120, 0.12, 'sawtooth', 0.05);
          if (hp <= 0) { mode = 'dead'; ended = true; bestScore.submit(KEY, Math.round(score)); hooks.onEnd(Math.round(score)); return; }
        }
      }
      for (let i = gems.length - 1; i >= 0; i--) {
        const g = gems[i];
        const d = Math.hypot(g.x - px, g.y - py);
        if (d < mag) {
          const a = Math.atan2(py - g.y, px - g.x);
          g.x += Math.cos(a) * 260 * dt; g.y += Math.sin(a) * 260 * dt;
        }
        if (d < 16) {
          xp += g.v; gems.splice(i, 1);
          audio.beep(880, 0.04, 'sine', 0.02);
          if (xp >= xpNeed) { xp -= xpNeed; level += 1; xpNeed = Math.round(xpNeed * 1.35 + 2); levelUp(); }
        }
      }
      score += dt * 2;
      hooks.onScore(Math.round(score));
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#070b1c'); bg.addColorStop(1, '#101736');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      for (const s of stars) {
        ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(t * 0.8 + s.tw));
        ctx.fillStyle = '#93c5fd'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (mode === 'title') {
        glowText(ctx, 'NOVA HORDE', W / 2, 150, 46, '#a78bfa');
        plainText(ctx, 'Auto-firing rig. Dodge the horde, hoover shards, pick real upgrades.', W / 2, 200, 15, '#cbd5e1');
        plainText(ctx, 'Survive 5 minutes — the Void Elite joins the hunt at 4:15.', W / 2, 224, 13, '#94a3b8');
        plainText(ctx, 'WASD / arrows or drag to move · click a card on level-up', W / 2, 262, 13, '#94a3b8');
        if (best) plainText(ctx, `BEST ${best}`, W / 2, 292, 14, '#fbbf24');
        overlayPanel(ctx, W / 2 - 130, 320, 260, 46);
        plainText(ctx, 'CLICK OR PRESS SPACE TO DEPLOY', W / 2, 348, 13, '#e9d5ff', 'center', 800);
        credit();
        return;
      }

      for (const g of gems) {
        ctx.fillStyle = g.v > 1 ? '#f472b6' : '#34d399';
        ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(t * 3);
        ctx.fillRect(-4, -4, 8, 8); ctx.restore();
      }
      for (const n of novas) {
        ctx.strokeStyle = `rgba(167,139,250,${Math.max(0, n.a)})`; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(px, py, n.r, 0, 7); ctx.stroke();
      }
      ctx.fillStyle = '#7dd3fc';
      for (const s of shots) { rr(ctx, s.x - 3, s.y - 3, 6, 6, 2); ctx.fill(); }
      for (let b = 0; b < blades; b++) {
        const a = bladeAng + (b * Math.PI * 2) / blades;
        ctx.save(); ctx.translate(px + Math.cos(a) * 46, py + Math.sin(a) * 46); ctx.rotate(a);
        ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, 5); ctx.lineTo(-6, -5); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      for (const e of enemies) {
        const col = e.kind === 3 ? '#c084fc' : e.kind === 2 ? '#fb7185' : e.kind === 1 ? '#7dd3fc' : '#f472b6';
        ctx.fillStyle = e.hit > 0 ? '#ffffff' : col;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(7,11,28,.85)';
        ctx.beginPath(); ctx.arc(e.x - e.r * 0.3, e.y - 2, 2.2, 0, 7); ctx.arc(e.x + e.r * 0.3, e.y - 2, 2.2, 0, 7); ctx.fill();
        if (e.hp < e.max) {
          ctx.fillStyle = '#1e293b'; ctx.fillRect(e.x - e.r, e.y - e.r - 8, e.r * 2, 4);
          ctx.fillStyle = '#4ade80'; ctx.fillRect(e.x - e.r, e.y - e.r - 8, (e.r * 2 * e.hp) / e.max, 4);
        }
      }
      ctx.save(); ctx.translate(px, py);
      if (hurt > 0.4) ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#a78bfa'; ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(10, 10); ctx.lineTo(0, 5); ctx.lineTo(-10, 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e0e7ff'; ctx.beginPath(); ctx.arc(0, -2, 3.4, 0, 7); ctx.fill();
      ctx.restore(); ctx.globalAlpha = 1;
      P.draw(ctx);

      const mm = Math.floor(t / 60), ss = Math.floor(t % 60);
      plainText(ctx, `${mm}:${String(ss).padStart(2, '0')} / 5:00`, 18, 22, 14, '#e2e8f0', 'left', 800);
      plainText(ctx, `KILLS ${kills}   LV ${level}`, W - 18, 22, 13, '#cbd5e1', 'right', 700);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(16, 32, 190, 9);
      ctx.fillStyle = hp > 35 ? '#4ade80' : '#f87171'; ctx.fillRect(16, 32, Math.max(0, (190 * hp) / 100), 9);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(16, 45, 190, 5);
      ctx.fillStyle = '#a78bfa'; ctx.fillRect(16, 45, Math.min(190, (190 * xp) / xpNeed), 5);

      if (mode === 'levelup') {
        ctx.fillStyle = 'rgba(4,7,18,.72)'; ctx.fillRect(0, 0, W, H);
        glowText(ctx, 'LEVEL UP — PICK ONE', W / 2, 120, 26, '#34d399');
        choices.forEach((c, i) => {
          const x = W / 2 - 330 + i * 225;
          ctx.fillStyle = '#111a3a'; rr(ctx, x, 160, 205, 150, 12); ctx.fill();
          ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.5; rr(ctx, x, 160, 205, 150, 12); ctx.stroke();
          plainText(ctx, c.name, x + 102, 200, 16, '#f1f5f9', 'center', 800);
          plainText(ctx, c.desc, x + 102, 236, 12, '#94a3b8', 'center', 600);
          plainText(ctx, `[${i + 1}]`, x + 102, 292, 13, '#a78bfa', 'center', 800);
        });
      }
      if (mode === 'dead' || mode === 'won') {
        ctx.fillStyle = 'rgba(4,7,18,.78)'; ctx.fillRect(0, 0, W, H);
        glowText(ctx, mode === 'won' ? 'HORDE CLEARED' : 'RIG DOWN', W / 2, 170, 40, mode === 'won' ? '#34d399' : '#f87171');
        plainText(ctx, `SCORE ${Math.round(score)} · KILLS ${kills} · LEVEL ${level}`, W / 2, 216, 16, '#e2e8f0');
        if (best) plainText(ctx, `BEST ${best}`, W / 2, 244, 14, '#fbbf24');
        overlayPanel(ctx, W / 2 - 130, 280, 260, 44);
        plainText(ctx, 'SPACE OR CLICK TO REDEPLOY', W / 2, 307, 13, '#e9d5ff', 'center', 800);
      }
      credit();
    }

    const loop = rafLoop((dt) => {
      if (!paused && mode === 'play') update(dt);
      if (mode !== 'title') P.update(dt);
      draw();
    });

    function pick(i: number) {
      if (mode !== 'levelup' || !choices[i]) return;
      choices[i].apply();
      mode = 'play';
      audio.beep(660, 0.08, 'square', 0.04);
    }

    const kd = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowleft', 'a'].includes(k)) keys.add('left');
      if (['arrowright', 'd'].includes(k)) keys.add('right');
      if (['arrowup', 'w'].includes(k)) keys.add('up');
      if (['arrowdown', 's'].includes(k)) keys.add('down');
      if (k === ' ') {
        e.preventDefault();
        if (mode === 'title' || mode === 'dead' || mode === 'won') reset();
      }
      if (mode === 'levelup' && ['1', '2', '3'].includes(k)) pick(Number(k) - 1);
      if (k === 'p') paused = !paused;
    };
    const ku = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowleft', 'a'].includes(k)) keys.delete('left');
      if (['arrowright', 'd'].includes(k)) keys.delete('right');
      if (['arrowup', 'w'].includes(k)) keys.delete('up');
      if (['arrowdown', 's'].includes(k)) keys.delete('down');
    };
    const pos = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    };
    const pd = (e: PointerEvent) => {
      const p = pos(e);
      if (mode === 'title' || mode === 'dead' || mode === 'won') { reset(); return; }
      if (mode === 'levelup') {
        const i = Math.floor((p.x - (W / 2 - 330)) / 225);
        if (p.y > 160 && p.y < 310 && i >= 0 && i < choices.length) pick(i);
        return;
      }
      touch = p;
    };
    const pm = (e: PointerEvent) => { if (touch) touch = pos(e); };
    const pu = () => { touch = null; };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    canvas.addEventListener('pointerdown', pd);
    canvas.addEventListener('pointermove', pm);
    window.addEventListener('pointerup', pu);

    return {
      restart: reset,
      stop: () => {
        loop.stop();
        window.removeEventListener('keydown', kd);
        window.removeEventListener('keyup', ku);
        canvas.removeEventListener('pointerdown', pd);
        canvas.removeEventListener('pointermove', pm);
        window.removeEventListener('pointerup', pu);
      },
      pause: () => { paused = !paused; }
    };
  }
};

export default engine;
