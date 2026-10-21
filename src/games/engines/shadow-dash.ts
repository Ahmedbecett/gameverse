import { setupCanvas, W, H, rafLoop, type EngineModule, type EngineHandle } from '../engine-types';
import { audio, bestScore, rr, glowText, plainText, Particles, seeded, starField, drawStars, overlayPanel, CREDIT } from '../fx';

/* Shadow Dash v2 — original endless runner by GameVerse Studio (Ahmed Becetti).
   5 escalating zones (levels) every 400 m: unique skies + weather FX (rain with
   lightning, rising embers, toxic grid, hyper streaks), diving drones from L3,
   oscillating lasers from L4, double-obstacle combos from L2, speed lines,
   afterimages, screen shake, zone banners. Parallax neon city, animated runner
   (run/jump/slide), barriers, laser gates, coins, particles, guest best score. */

type Zone = {
  name: string;
  sky: [string, string, string, string];
  orb: string;
  glowA: string;
  glowB: string;
  accent: string;
  weather: 'none' | 'rain' | 'ember' | 'grid' | 'streak';
  cap: number;
  spawnK: number;
};

const ZONES: Zone[] = [
  { name: 'NEON DOCKS', sky: ['#0b0620', '#3b1170', '#7c2d92', '#12081f'], orb: '#fda4af', glowA: 'rgba(251,113,133,.95)', glowB: 'rgba(217,70,239,', accent: '#22d3ee', weather: 'none', cap: 760, spawnK: 1 },
  { name: 'ELECTRIC RAIN', sky: ['#04101c', '#0b3550', '#155e75', '#04101c'], orb: '#bae6fd', glowA: 'rgba(186,230,253,.9)', glowB: 'rgba(56,189,248,', accent: '#38bdf8', weather: 'rain', cap: 820, spawnK: 0.92 },
  { name: 'EMBER DISTRICT', sky: ['#180404', '#7c1d1d', '#c2410c', '#150404'], orb: '#fed7aa', glowA: 'rgba(254,215,170,.95)', glowB: 'rgba(249,115,22,', accent: '#fb923c', weather: 'ember', cap: 870, spawnK: 0.86 },
  { name: 'TOXIC GRID', sky: ['#02120a', '#064e3b', '#15803d', '#02100a'], orb: '#bbf7d0', glowA: 'rgba(187,247,208,.9)', glowB: 'rgba(34,197,94,', accent: '#4ade80', weather: 'grid', cap: 920, spawnK: 0.8 },
  { name: 'OVERDRIVE', sky: ['#12031f', '#4c0a6e', '#a21caf', '#0d0216'], orb: '#f5d0fe', glowA: 'rgba(245,208,254,.95)', glowB: 'rgba(217,70,239,', accent: '#e879f9', weather: 'streak', cap: 980, spawnK: 0.74 }
];
const ZONE_METERS = 400;
const GROUND = H - 64;

type Ob = { kind: 'barrier' | 'laser' | 'drone'; x: number; phase: number; y: number; diving: boolean; risen: boolean };
type Coin = { x: number; y: number; taken?: boolean; spin: number };

const engine: EngineModule = {
  start(canvas, hooks): EngineHandle {
    const ctx = setupCanvas(canvas);
    const stars = starField(7, 90, W, H * 0.6);
    const rnd = seeded(1337);
    const farB = Array.from({ length: 26 }, (_, i) => ({ x: i * 90 + rnd() * 40, w: 46 + rnd() * 44, h: 90 + rnd() * 130, win: rnd() }));
    const midB = Array.from({ length: 20 }, (_, i) => ({ x: i * 130 + rnd() * 60, w: 60 + rnd() * 60, h: 60 + rnd() * 110, win: rnd() }));
    const P = new Particles();
    /* weather + ambience systems (one per zone, only the active one is drawn) */
    const rain = Array.from({ length: 90 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 520 + Math.random() * 420, l: 8 + Math.random() * 10 }));
    const embers = Array.from({ length: 44 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 26 + Math.random() * 60, sw: Math.random() * 6, s: 1 + Math.random() * 2.2 }));
    const gridCols = Array.from({ length: 16 }, (_, i) => ({ x: i * (W / 16) + 6 + rnd() * 20, y: Math.random() * H, v: 150 + rnd() * 240 }));
    const streaks = Array.from({ length: 26 }, () => ({ x: Math.random() * W, y: Math.random() * H * 0.85, v: 420 + Math.random() * 560, l: 20 + Math.random() * 46 }));
    const slines = Array.from({ length: 14 }, () => ({ x: Math.random() * W, y: 40 + Math.random() * (H - 120), l: 30 + Math.random() * 70 }));
    const poles = Array.from({ length: 5 }, (_, i) => ({ x: i * 230 + 120 }));

    let mode: 'title' | 'run' | 'dead' = 'title';
    let dist = 0, speed = 300, coins = 0, score = 0, time = 0, deadT = 0;
    let py = GROUND, vy = 0, sliding = 0, jumpBuf = 0, runPhase = 0;
    let obs: Ob[] = [], coinList: Coin[] = [], nextSpawn = 600;
    let scarf: { x: number; y: number }[] = [];
    let paused = false;
    let level = 1, zoneIdx = 0, bannerT = 0, flashT = 0, shake = 0, boltT = 4;
    let ghosts: { y: number; ph: number; a: number }[] = [], ghostT = 0;
    const best = bestScore.get('shadow-dash');

    const PX = 150;
    const playerH = () => (sliding > 0 ? 26 : 46);
    const meters = () => Math.floor(dist / 12);
    /* oscillating laser beams (zone 4+): beams ride UP to 22px — sliding always
       safe, standing has a tiny skill window at the top of the cycle */
    const laserOff = (o: Ob) => (level >= 4 ? -(Math.abs(Math.sin(time * 2.4 + o.phase)) * 22) : 0);

    function reset() {
      dist = 0; speed = 300; coins = 0; score = 0; time = 0; deadT = 0;
      py = GROUND; vy = 0; sliding = 0; jumpBuf = 0;
      obs = []; coinList = []; nextSpawn = 700; scarf = []; ghosts = [];
      level = 1; zoneIdx = 0; bannerT = 0; flashT = 0; shake = 0;
      mode = 'run';
      hooks.onScore(0);
    }

    function die() {
      mode = 'dead'; deadT = 0; shake = 15;
      score = Math.floor(dist / 12) + coins * 25;
      bestScore.submit('shadow-dash', score);
      hooks.onScore(score);
      hooks.onEnd(score);
      P.burst(PX, py - 20, 46, ['#22d3ee', '#a855f7', '#f472b6', '#fbbf24'], 320, 500, 4);
      audio.beep(220, 0.4, 'sawtooth', 0.06, 60);
    }

    function spawn() {
      const z = ZONES[zoneIdx];
      const x = W + 80;
      const roll = Math.random();
      const push = (kind: Ob['kind'], ox: number) => obs.push({ kind, x: ox, phase: Math.random() * Math.PI * 2, y: GROUND - 100, diving: false, risen: false });
      const first: Ob['kind'] = roll < 0.36 ? 'barrier' : roll < 0.66 ? 'laser' : 'drone';
      push(first, x);
      /* zone 2+: double-obstacle combos (jump → slide sequences), spacing scales
         with speed so the pair always stays physically clearable */
      let comboX = 0;
      if (level >= 2 && first !== 'drone' && Math.random() < 0.3) {
        comboX = x + Math.max(260, speed * 0.95);
        push(first === 'barrier' ? 'laser' : 'barrier', comboX);
      }
      if (Math.random() < 0.75) {
        const n = 4 + ((Math.random() * 4) | 0);
        const arc = Math.random() < 0.4;
        const cx0 = (comboX || x) + 140;
        for (let i = 0; i < n; i++) coinList.push({ x: cx0 + i * 42, y: arc ? GROUND - 60 - Math.sin((i / n) * Math.PI) * 70 : GROUND - 46, spin: Math.random() * 6 });
      }
      nextSpawn = (320 + Math.random() * 300 + speed * 0.35) * z.spawnK;
    }

    function physics(dt: number) {
      time += dt;
      const nl = Math.min(ZONES.length, Math.floor(meters() / ZONE_METERS) + 1);
      if (nl !== level) {
        level = nl; zoneIdx = nl - 1; bannerT = 2.4; flashT = 0.45;
        audio.chord([392, 523, 659]);
        P.burst(PX, py - 30, 26, ['#ffffff', ZONES[zoneIdx].accent, '#fbbf24'], 220, 120, 3);
      }
      const z = ZONES[zoneIdx];
      speed = Math.min(z.cap, speed + dt * 11);
      dist += speed * dt;
      runPhase += dt * (speed / 34);
      if (jumpBuf > 0) { jumpBuf -= dt; if (py >= GROUND - 0.5) { vy = -640; py -= 1; sliding = 0; audio.beep(520, 0.12, 'square', 0.035, 760); P.burst(PX, GROUND, 8, ['#94a3b8', '#64748b'], 90, 260, 2); } }
      vy += 1750 * dt;
      py = Math.min(GROUND, py + vy * dt);
      if (py >= GROUND) vy = 0;
      if (sliding > 0) sliding -= dt;

      ghostT -= dt;
      if (speed > 660 && ghostT <= 0) { ghostT = 0.05; ghosts.push({ y: py, ph: playerH(), a: 0.3 }); if (ghosts.length > 6) ghosts.shift(); }

      nextSpawn -= speed * dt;
      if (nextSpawn <= 0) spawn();
      for (const o of obs) {
        o.x -= speed * dt;
        if (o.kind === 'drone') {
          /* zone 3+: drones dive at the runner, then climb back to patrol height */
          if (level >= 3 && !o.diving && !o.risen && o.x < PX + 250 && o.x > PX - 40) o.diving = true;
          if (o.diving) { o.y += 470 * dt; if (o.y >= GROUND - 40) { o.y = GROUND - 40; o.diving = false; o.risen = true; } } else if (o.risen) { o.y = Math.max(GROUND - 100, o.y - 320 * dt); } else { o.y = GROUND - 100 + Math.sin(time * 4 + o.x * 0.02) * 6; }
        }
      }
      for (const c of coinList) { c.x -= speed * dt; c.spin += dt * 7; }
      obs = obs.filter((o) => o.x > -120);
      coinList = coinList.filter((c) => c.x > -60 && !c.taken);

      scarf.unshift({ x: PX - 8, y: py - playerH() + 8 });
      if (scarf.length > 12) scarf.pop();

      const ph = playerH();
      for (const o of obs) {
        if (o.kind === 'barrier' && PX + 16 > o.x && PX - 14 < o.x + 34 && py > GROUND - 40) { die(); return; }
        if (o.kind === 'laser' && PX + 14 > o.x && PX - 12 < o.x + 10) {
          const off = laserOff(o);
          const b1 = GROUND - 30 + off, b2 = GROUND - 40 + off;
          if ((py - ph < b1 + 4 && py > b1) || (py - ph < b2 + 4 && py > b2)) { die(); return; }
        }
        if (o.kind === 'drone' && PX + 16 > o.x - 20 && PX - 14 < o.x + 20 && py - ph < o.y + 12 && py > o.y - 24) { die(); return; }
      }
      for (const c of coinList) {
        if (!c.taken && Math.abs(c.x - PX) < 26 && Math.abs(c.y - (py - ph / 2)) < 34) {
          c.taken = true; coins++;
          audio.beep(880 + coins * 8, 0.07, 'triangle', 0.04, 1320);
          P.burst(c.x, c.y, 10, ['#fbbf24', '#fde68a', '#f59e0b'], 140, 220, 2.4);
        }
      }
      score = Math.floor(dist / 12) + coins * 25;
      hooks.onScore(score);
      P.update(dt);
    }

    function updateWeather(dt: number) {
      const z = ZONES[zoneIdx];
      if (z.weather === 'rain') {
        for (const d of rain) { d.y += d.v * dt; d.x -= 260 * dt; if (d.y > H) { d.y = -12; d.x = Math.random() * (W + 120); } if (d.x < -12) d.x = W + 10; }
        boltT -= dt;
        if (boltT <= 0 && mode !== 'dead') { boltT = 3 + Math.random() * 5; flashT = Math.max(flashT, 0.55); audio.beep(64, 0.55, 'sawtooth', 0.05, 36); }
      } else if (z.weather === 'ember') {
        for (const e of embers) { e.y -= e.v * dt; e.sw += dt * 3; e.x += Math.sin(e.sw) * 22 * dt; if (e.y < -8) { e.y = H + 8; e.x = Math.random() * W; } }
      } else if (z.weather === 'grid') {
        for (const g of gridCols) { g.y += g.v * dt; if (g.y > H + 60) g.y = -60; }
      } else if (z.weather === 'streak') {
        for (const s of streaks) { s.x -= s.v * dt; if (s.x < -60) { s.x = W + 60; s.y = Math.random() * H * 0.85; } }
      }
      for (const l of slines) { l.x -= (speed * 2.2 + 300) * dt; if (l.x < -80) { l.x = W + 40; l.y = 40 + Math.random() * (H - 120); } }
      for (const p of poles) { p.x -= speed * 1.35 * dt; if (p.x < -60) p.x += 5 * 230; }
    }

    /* ---------- drawing ---------- */
    function city() {
      const z = ZONES[zoneIdx];
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, z.sky[0]); sky.addColorStop(0.45, z.sky[1]); sky.addColorStop(0.75, z.sky[2]); sky.addColorStop(1, z.sky[3]);
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      drawStars(ctx, stars, time, 0.7);
      if (z.weather === 'grid') {
        ctx.fillStyle = 'rgba(74,222,128,.5)';
        for (const g of gridCols) for (let i = 0; i < 6; i++) ctx.fillRect(g.x, g.y - i * 14, 3, 8 - i);
      }
      if (z.weather === 'streak') {
        ctx.strokeStyle = 'rgba(244,114,182,.35)'; ctx.lineWidth = 1.6;
        for (const s of streaks) { ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + s.l, s.y); ctx.stroke(); }
      }
      const sunX = W * 0.74, sunY = H * 0.52;
      const sg = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 130);
      sg.addColorStop(0, z.glowA); sg.addColorStop(0.35, `${z.glowB}.5)`); sg.addColorStop(1, `${z.glowB}0)`);
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sunX, sunY, 130, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = z.orb; ctx.beginPath(); ctx.arc(sunX, sunY, 42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(15,5,40,.35)';
      for (let i = 0; i < 5; i++) ctx.fillRect(sunX - 60, sunY - 20 + i * 14, 120, 5);

      // far skyline
      const off1 = (dist * 0.18) % 2340;
      ctx.fillStyle = '#1e1046';
      for (const b of farB) {
        const x = ((b.x - off1) % 2340 + 2340) % 2340 - 200;
        ctx.fillRect(x, GROUND - 40 - b.h, b.w, b.h + 40);
      }
      ctx.fillStyle = 'rgba(250,204,21,.5)';
      for (const b of farB) {
        const x = ((b.x - off1) % 2340 + 2340) % 2340 - 200;
        for (let wy = 0; wy < b.h - 14; wy += 18) for (let wx = 6; wx < b.w - 8; wx += 14)
          if (((wx * 7 + wy * 3 + b.win * 100) | 0) % 5 < 2) ctx.fillRect(x + wx, GROUND - 30 - b.h + wy, 4, 6);
      }
      // mid buildings with zone-accent neon edges
      const off2 = (dist * 0.45) % 2600;
      for (const b of midB) {
        const x = ((b.x - off2) % 2600 + 2600) % 2600 - 260;
        ctx.fillStyle = '#150a33';
        ctx.fillRect(x, GROUND - 20 - b.h, b.w, b.h + 20);
        ctx.save();
        ctx.globalAlpha = 0.5; ctx.strokeStyle = z.accent; ctx.lineWidth = 1.4;
        ctx.strokeRect(x + 0.5, GROUND - 20 - b.h + 0.5, b.w - 1, b.h + 20);
        ctx.globalAlpha = 0.28; ctx.fillStyle = z.accent;
        for (let wy = 10; wy < b.h - 8; wy += 22) ctx.fillRect(x + 6, GROUND - 12 - b.h + wy, b.w - 12, 3);
        ctx.restore();
      }
      // ground
      const gg = ctx.createLinearGradient(0, GROUND, 0, H);
      gg.addColorStop(0, '#160b2e'); gg.addColorStop(1, '#05030d');
      ctx.fillStyle = gg; ctx.fillRect(0, GROUND, W, H - GROUND);
      ctx.save();
      ctx.globalAlpha = 0.75; ctx.strokeStyle = z.accent; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, GROUND); ctx.lineTo(W, GROUND); ctx.stroke();
      ctx.globalAlpha = 0.25; ctx.lineWidth = 1;
      const goff = (dist * 1) % 80;
      for (let x = -goff; x < W; x += 80) { ctx.beginPath(); ctx.moveTo(x, GROUND); ctx.lineTo(x - 40, H); ctx.stroke(); }
      ctx.restore();
    }

    function polesDraw() {
      const z = ZONES[zoneIdx];
      for (const p of poles) {
        if (p.x < -40 || p.x > W + 40) continue;
        ctx.fillStyle = '#0b0716';
        ctx.fillRect(p.x - 2, GROUND - 96, 4, 96);
        ctx.fillRect(p.x - 2, GROUND - 96, 16, 3);
        ctx.fillStyle = z.accent; ctx.shadowColor = z.accent; ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.arc(p.x + 15, GROUND - 93, 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,.05)';
        ctx.beginPath(); ctx.ellipse(p.x + 10, GROUND + 8, 34, 8, 0, 0, Math.PI * 2); ctx.fill();
      }
    }

    function weatherFront() {
      const z = ZONES[zoneIdx];
      if (z.weather === 'rain') {
        ctx.strokeStyle = 'rgba(147,197,253,.45)'; ctx.lineWidth = 1.4;
        for (const d of rain) { ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + 5, d.y + d.l); ctx.stroke(); }
      } else if (z.weather === 'ember') {
        for (const e of embers) {
          ctx.globalAlpha = 0.5 + 0.4 * Math.sin(time * 3 + e.sw);
          ctx.fillStyle = Math.sin(e.sw) > 0 ? '#fbbf24' : '#fb7185';
          ctx.beginPath(); ctx.arc(e.x, e.y, e.s, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      if (speed > 640 && mode === 'run') {
        ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 1.5;
        for (const l of slines) { ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(l.x + l.l, l.y); ctx.stroke(); }
      }
    }

    function runner() {
      const ph = playerH();
      const x = PX, y = py;
      ctx.save();
      // afterimages at high speed
      for (const g of ghosts) {
        ctx.globalAlpha = g.a * 0.55;
        ctx.fillStyle = '#67e8f9';
        rr(ctx, x - 9 - (0.3 - g.a) * 42, g.y - g.ph + 6, 18, g.ph * 0.52, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // scarf trail
      ctx.strokeStyle = 'rgba(244,114,182,.85)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath();
      scarf.forEach((p, i) => { const w = Math.sin(time * 9 + i) * 3; if (i === 0) ctx.moveTo(p.x, p.y + w); else ctx.lineTo(p.x - i * 2, p.y + w); });
      ctx.stroke();
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.beginPath(); ctx.ellipse(x, GROUND + 6, 24, 7, 0, 0, Math.PI * 2); ctx.fill();
      // legs (run cycle)
      const swing = Math.sin(runPhase), swing2 = Math.sin(runPhase + Math.PI);
      ctx.lineWidth = 6; ctx.lineCap = 'round';
      const hipY = y - ph * 0.42;
      const airborne = py < GROUND - 1;
      const legA = airborne ? 0.7 : swing * 0.9, legB = airborne ? -0.5 : swing2 * 0.9;
      for (const [a, col] of [[legA, '#0e7490'], [legB, '#155e75']] as const) {
        ctx.strokeStyle = col;
        ctx.beginPath(); ctx.moveTo(x, hipY);
        ctx.lineTo(x + Math.sin(a) * 16, hipY + Math.cos(a) * 16);
        ctx.lineTo(x + Math.sin(a) * 22 + 6, hipY + Math.cos(a) * 30);
        ctx.stroke();
      }
      // torso
      const bodyGrad = ctx.createLinearGradient(x - 10, y - ph, x + 10, y);
      bodyGrad.addColorStop(0, '#22d3ee'); bodyGrad.addColorStop(1, '#7c3aed');
      ctx.fillStyle = bodyGrad;
      rr(ctx, x - 9, y - ph + (sliding > 0 ? 4 : 6), 18, ph * 0.52, 7); ctx.fill();
      // arms
      ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 5;
      const armA = airborne ? -0.9 : swing2 * 0.8;
      ctx.beginPath(); ctx.moveTo(x, y - ph + 12); ctx.lineTo(x + Math.sin(armA) * 14, y - ph + 12 + Math.cos(armA) * 12); ctx.stroke();
      // head + visor
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(x + 3, y - ph + 2, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#22d3ee';
      ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 10;
      rr(ctx, x - 1, y - ph - 1, 12, 5, 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.restore();
    }

    function obstacles() {
      for (const o of obs) {
        if (o.kind === 'barrier') {
          ctx.fillStyle = '#1f2937'; rr(ctx, o.x, GROUND - 38, 34, 38, 4); ctx.fill();
          ctx.fillStyle = '#f59e0b';
          for (let i = 0; i < 3; i++) ctx.fillRect(o.x + 3, GROUND - 34 + i * 12, 28, 5);
          ctx.fillStyle = 'rgba(245,158,11,.8)'; ctx.shadowColor = '#f59e0b'; ctx.shadowBlur = 8;
          ctx.fillRect(o.x, GROUND - 40, 34, 3); ctx.shadowBlur = 0;
        } else if (o.kind === 'laser') {
          const off = laserOff(o);
          ctx.fillStyle = '#334155'; rr(ctx, o.x - 4, GROUND - 66, 10, 66, 3); ctx.fill();
          rr(ctx, o.x + 4, GROUND - 66, 10, 66, 3); ctx.fill();
          const flick = 0.65 + 0.35 * Math.sin(time * 30);
          ctx.strokeStyle = `rgba(248,113,113,${flick})`; ctx.lineWidth = 4;
          ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 14;
          ctx.beginPath(); ctx.moveTo(o.x + 2, GROUND - 30 + off); ctx.lineTo(o.x + 8, GROUND - 30 + off); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(o.x + 2, GROUND - 40 + off); ctx.lineTo(o.x + 8, GROUND - 40 + off); ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(o.x + 5, GROUND - 62, 3.4, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(0,0,0,.35)';
          ctx.beginPath(); ctx.ellipse(o.x, GROUND + 6, 20, 5, 0, 0, Math.PI * 2); ctx.fill();
          if (o.diving) {
            ctx.strokeStyle = 'rgba(244,114,182,.4)'; ctx.lineWidth = 2; ctx.setLineDash([5, 6]);
            ctx.beginPath(); ctx.moveTo(o.x, GROUND - 100); ctx.lineTo(o.x, o.y - 10); ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.fillStyle = '#475569';
          ctx.beginPath(); ctx.ellipse(o.x, o.y, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#94a3b8';
          ctx.beginPath(); ctx.ellipse(o.x, o.y - 4, 14, 7, 0, Math.PI, 0); ctx.fill();
          ctx.strokeStyle = 'rgba(148,163,184,.7)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(o.x, o.y - 12, 20, 4, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = o.diving ? '#f87171' : '#f472b6';
          ctx.shadowColor = o.diving ? '#ef4444' : '#f472b6'; ctx.shadowBlur = o.diving ? 18 : 12;
          ctx.beginPath(); ctx.arc(o.x, o.y + 3, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
        }
      }
      for (const c of coinList) {
        const sx = Math.abs(Math.cos(c.spin));
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.scale(Math.max(0.18, sx), 1);
        const cg = ctx.createRadialGradient(-3, -4, 2, 0, 0, 13);
        cg.addColorStop(0, '#fef9c3'); cg.addColorStop(0.55, '#fbbf24'); cg.addColorStop(1, '#b45309');
        ctx.fillStyle = cg; ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(120,53,15,.8)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }

    function hud() {
      const z = ZONES[zoneIdx];
      plainText(ctx, `${meters()} m`, 18, 26, 17, '#e2e8f0', 'left', 800);
      ctx.save();
      ctx.translate(96, 26); ctx.scale(Math.max(0.2, Math.abs(Math.cos(time * 6))), 1);
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      plainText(ctx, `× ${coins}`, 112, 26, 16, '#fde68a', 'left', 800);
      plainText(ctx, `LVL ${level} · ${z.name}`, 18, 50, 13, z.accent, 'left', 800);
      const prog = level >= ZONES.length ? 1 : (meters() % ZONE_METERS) / ZONE_METERS;
      ctx.fillStyle = 'rgba(148,163,184,.25)'; rr(ctx, 18, 60, 120, 5, 3); ctx.fill();
      ctx.fillStyle = z.accent; rr(ctx, 18, 60, 120 * prog, 5, 3); ctx.fill();
      plainText(ctx, `BEST ${Math.max(best, score)}`, W - 16, 26, 14, 'rgba(226,232,240,.75)', 'right', 700);
      const sp = speed / ZONES[ZONES.length - 1].cap;
      ctx.fillStyle = 'rgba(148,163,184,.25)'; rr(ctx, W - 150, 40, 134, 7, 4); ctx.fill();
      ctx.fillStyle = sp > 0.8 ? '#f472b6' : '#22d3ee'; rr(ctx, W - 150, 40, 134 * Math.min(1, sp), 7, 4); ctx.fill();
    }

    function title() {
      city();
      polesDraw();
      weatherFront();
      overlayPanel(ctx, W / 2 - 240, H / 2 - 128, 480, 256);
      glowText(ctx, 'SHADOW DASH', W / 2, H / 2 - 76, 44, '#a855f7', 26);
      plainText(ctx, 'Run the neon city — jump barriers, slide under lasers, dodge drones.', W / 2, H / 2 - 30, 15, '#cbd5e1');
      plainText(ctx, '5 zones every 400 m: rain, embers, toxic grid, overdrive.', W / 2, H / 2 - 8, 14, '#94a3b8');
      plainText(ctx, 'L2 double obstacles · L3 diving drones · L4 swinging lasers', W / 2, H / 2 + 12, 13, '#94a3b8');
      plainText(ctx, 'Space / ↑ / tap = jump · ↓ / swipe down = slide', W / 2, H / 2 + 34, 14, '#94a3b8');
      plainText(ctx, `Best: ${best}`, W / 2, H / 2 + 58, 15, '#fbbf24', 'center', 800);
      glowText(ctx, Math.sin(time * 4) > 0 ? 'TAP OR PRESS SPACE TO START' : '· · ·', W / 2, H / 2 + 90, 16, '#22d3ee', 12);
      plainText(ctx, CREDIT, W / 2, H / 2 + 116, 11, 'rgba(148,163,184,.8)');
    }

    function dead() {
      overlayPanel(ctx, W / 2 - 220, H / 2 - 118, 440, 236);
      glowText(ctx, 'RUN OVER', W / 2, H / 2 - 70, 36, '#f472b6', 22);
      plainText(ctx, `Score ${score}  ·  Coins ${coins}  ·  ${meters()} m`, W / 2, H / 2 - 24, 17, '#e2e8f0', 'center', 800);
      plainText(ctx, `Reached LVL ${level} — ${ZONES[zoneIdx].name}`, W / 2, H / 2 + 2, 14, ZONES[zoneIdx].accent, 'center', 800);
      plainText(ctx, `Best ${bestScore.get('shadow-dash')}`, W / 2, H / 2 + 26, 15, '#fbbf24', 'center', 800);
      glowText(ctx, Math.sin(time * 4) > 0 ? 'TAP OR PRESS SPACE TO RUN AGAIN' : '· · ·', W / 2, H / 2 + 62, 15, '#22d3ee', 12);
      plainText(ctx, CREDIT, W / 2, H / 2 + 94, 11, 'rgba(148,163,184,.8)');
    }

    const loop = rafLoop((dt) => {
      if (paused) return;
      if (mode === 'run') physics(dt); else time += dt;
      if (mode === 'dead') { deadT += dt; P.update(dt); shake = Math.max(0, shake - dt * 26); }
      updateWeather(dt);
      if (bannerT > 0) bannerT -= dt;
      if (flashT > 0) flashT -= dt * 1.8;
      for (const g of ghosts) g.a -= dt * 0.9;
      ghosts = ghosts.filter((g) => g.a > 0);
      if (mode === 'title') { title(); return; }
      ctx.save();
      if (shake > 0.3) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      city();
      polesDraw();
      obstacles();
      runner();
      P.draw(ctx);
      ctx.restore();
      weatherFront();
      if (flashT > 0) { ctx.fillStyle = `rgba(255,255,255,${Math.min(0.5, flashT * 0.5)})`; ctx.fillRect(0, 0, W, H); }
      hud();
      if (bannerT > 0 && mode === 'run') {
        ctx.globalAlpha = Math.max(0, Math.min(1, bannerT > 2 ? (2.4 - bannerT) * 2.5 : bannerT / 0.8));
        glowText(ctx, `ZONE ${level}`, W / 2, H * 0.28, 34, ZONES[zoneIdx].accent, 20);
        plainText(ctx, ZONES[zoneIdx].name, W / 2, H * 0.28 + 30, 16, '#e2e8f0', 'center', 800);
        ctx.globalAlpha = 1;
      }
      if (mode === 'dead') dead();
    });

    /* ---------- input ---------- */
    const jump = () => { audio.unlock(); if (mode !== 'run') { reset(); return; } jumpBuf = 0.14; };
    const slide = () => { if (mode === 'run') { sliding = 0.55; if (py < GROUND - 1) vy = 900; audio.beep(300, 0.1, 'sawtooth', 0.03, 140); } };
    const kd = (e: KeyboardEvent) => {
      if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) { e.preventDefault(); jump(); }
      if (['ArrowDown', 'KeyS'].includes(e.code)) { e.preventDefault(); slide(); }
    };
    let touchY = 0;
    const pd = (e: PointerEvent) => { audio.unlock(); touchY = e.clientY; if (mode !== 'run') reset(); };
    const pu = (e: PointerEvent) => { if (mode === 'run' && e.clientY - touchY > 26) slide(); else if (mode === 'run') jump(); };
    window.addEventListener('keydown', kd);
    canvas.addEventListener('pointerdown', pd);
    canvas.addEventListener('pointerup', pu);

    return {
      restart() { reset(); },
      stop() {
        loop.stop();
        window.removeEventListener('keydown', kd);
        canvas.removeEventListener('pointerdown', pd);
        canvas.removeEventListener('pointerup', pu);
      },
      pause() { paused = !paused; }
    };
  }
};
export default engine;
