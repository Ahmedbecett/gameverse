import { setupCanvas, W, H, rafLoop, type EngineModule, type EngineHandle } from '../engine-types';
import { audio, bestScore, rr, glowText, plainText, Particles, seeded, starField, drawStars, overlayPanel, CREDIT } from '../fx';

/* Nitro Street v2 — original top-down night racer by GameVerse Studio (Ahmed Becetti).
   3-circuit championship: NEON DOCKS (9 km), MIDNIGHT BRIDGE (11 km, suspension
   bridge scenery, faster rivals), SKYLINE STORM (13 km, rain, sharpest curves).
   Circuits unlock in order and persist per browser; per-circuit best times;
   rival body styles; skid marks; street-light pools; boost speed lines;
   victory fireworks; countdown start; race position & time; guest best score. */

type Course = {
  name: string; total: number; a: number; f1: number; b: number; f2: number; p2: number;
  rival: number; sky: [string, string]; bld: string; accent: string; weather: 'none' | 'rain'; bridge: boolean;
};

const COURSES: Course[] = [
  { name: 'NEON DOCKS', total: 9000, a: 170, f1: 0.0016, b: 110, f2: 0.00071, p2: 2, rival: 470, sky: ['#05030f', '#2a0f52'], bld: '#140a2e', accent: '#a855f7', weather: 'none', bridge: false },
  { name: 'MIDNIGHT BRIDGE', total: 11000, a: 220, f1: 0.0013, b: 130, f2: 0.0006, p2: 1.4, rival: 498, sky: ['#020a16', '#0e3050'], bld: '#0a1c33', accent: '#38bdf8', weather: 'none', bridge: true },
  { name: 'SKYLINE STORM', total: 13000, a: 255, f1: 0.0011, b: 150, f2: 0.0005, p2: 1.1, rival: 524, sky: ['#0d0217', '#3b0764'], bld: '#17082e', accent: '#e879f9', weather: 'rain', bridge: false }
];

const ROAD_W = 380;

type Car = { s: number; x: number; speed: number; color: string; accent: string; lane: number; style: number; isPlayer?: boolean };
type Mark = { s: number; x: number; a: number };

const loadNum = (key: string, def: number): number => {
  try { return Number(window.localStorage.getItem(key) ?? def) || def; } catch { return def; }
};
const saveNum = (key: string, v: number) => { try { window.localStorage.setItem(key, String(v)); } catch { /* private mode */ } };

const engine: EngineModule = {
  start(canvas, hooks): EngineHandle {
    const ctx = setupCanvas(canvas);
    const stars = starField(21, 70, W, H * 0.4);
    const rnd = seeded(9001);
    const props = Array.from({ length: 60 }, (_, i) => ({ s: i * 320 + rnd() * 140, side: rnd() < 0.5 ? -1 : 1, kind: (rnd() * 4) | 0 }));
    const drops = Array.from({ length: 80 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 560 + Math.random() * 420, l: 9 + Math.random() * 10 }));
    const P = new Particles();

    let mode: 'title' | 'count' | 'race' | 'done' = 'title';
    let count = 0, raceT = 0, time = 0, paused = false, shake = 0;
    let courseIdx = 0;
    let unlocked = Math.min(COURSES.length, Math.max(1, loadNum('gv-nitro-unlock', 1)));
    let player: Car = { s: 0, x: W / 2, speed: 0, color: '#22d3ee', accent: '#0e7490', lane: 0, style: 0, isPlayer: true };
    let rivals: Car[] = [];
    let nitro = 100, boosting = false, finishPos = 0, finishTime = 0, lastScore = 0;
    let newBestTime = false, justUnlocked = false, fireT = 0, fnext = 0;
    let marks: Mark[] = [], markT = 0;
    type KeysExt = { left: boolean; right: boolean; brake: boolean; nitro?: boolean };
    const keys: KeysExt = { left: false, right: false, brake: false };
    const best = bestScore.get('nitro-street');
    const bestTime = (i: number) => loadNum(`gv-nitro-bt-${i}`, 0);

    const co = () => COURSES[courseIdx];
    const curve = (s: number) => { const c = co(); return W / 2 + Math.sin(s * c.f1) * c.a + Math.sin(s * c.f2 + c.p2) * c.b; };
    /* projection: world distance s → screen row (same math for road, props, marks) */
    const proj = (s: number) => {
      const rel = s - player.s;
      const k = 1 - Math.max(-80, Math.min(900, rel)) / 900;
      const y = H * 0.42 + k * H * 0.58;
      const cx = curve(s) * (0.35 + 0.65 * k) + (W / 2) * (1 - (0.35 + 0.65 * k));
      const w = ROAD_W * (0.22 + 0.78 * k);
      return { rel, k, y, cx, w };
    };

    const rowRects = COURSES.map((_, i) => ({ x: W / 2 - 240, y: H / 2 - 64 + i * 46, w: 480, h: 38 }));

    function reset(i: number) {
      courseIdx = i;
      player = { s: 0, x: curve(0), speed: 0, color: '#22d3ee', accent: '#0e7490', lane: 0, style: 0, isPlayer: true };
      rivals = [
        { s: -60, x: curve(0) - 90, speed: 0, color: '#f472b6', accent: '#9d174d', lane: -1, style: 1 },
        { s: -110, x: curve(0) + 90, speed: 0, color: '#a3e635', accent: '#3f6212', lane: 1, style: 2 },
        { s: -160, x: curve(0), speed: 0, color: '#fb923c', accent: '#9a3412', lane: 0, style: 1 }
      ];
      nitro = 100; boosting = false; raceT = 0; finishPos = 0; finishTime = 0; lastScore = 0;
      newBestTime = false; justUnlocked = false; fireT = 0; marks = [];
      mode = 'count'; count = 3.4;
      hooks.onScore(0);
    }

    function physics(dt: number) {
      const c = co();
      raceT += dt;
      // player control
      const steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      boosting = nitro > 1 && !keys.brake && (keys.nitro ?? false);
      const target = keys.brake ? 180 : boosting ? 660 : 520;
      player.speed += (target - player.speed) * Math.min(1, dt * 2.2);
      if (boosting) { nitro = Math.max(0, nitro - dt * 34); P.burst(player.x, H - 60, 3, ['#22d3ee', '#67e8f9', '#a5f3fc'], 120, -60, 3); }
      else nitro = Math.min(100, nitro + dt * 7);
      player.x += steer * 300 * dt * (0.5 + player.speed / 700);
      // skid marks when carving hard
      markT -= dt;
      if (steer !== 0 && player.speed > 430 && markT <= 0) {
        markT = 0.04;
        marks.push({ s: player.s, x: player.x - 16, a: 0.5 }, { s: player.s, x: player.x + 16, a: 0.5 });
        if (marks.length > 90) marks.splice(0, marks.length - 90);
      }
      const cx0 = curve(player.s);
      const half = ROAD_W / 2 - 26;
      if (player.x < cx0 - half) { player.x = cx0 - half; player.speed *= 0.96; shake = Math.max(shake, 4); P.burst(player.x - 16, H - 90, 4, ['#fbbf24', '#f97316'], 120, 200, 2); }
      if (player.x > cx0 + half) { player.x = cx0 + half; player.speed *= 0.96; shake = Math.max(shake, 4); P.burst(player.x + 16, H - 90, 4, ['#fbbf24', '#f97316'], 120, 200, 2); }
      player.s += player.speed * dt;

      // rivals: rubber-banded AI that steers toward lane offsets of the curve
      for (const r of rivals) {
        const base = c.rival + ((r.lane + 2) % 3) * 12;
        r.speed += (base - r.speed) * Math.min(1, dt * 1.6);
        r.s += r.speed * dt;
        const tx = curve(r.s) + r.lane * 105 + Math.sin(r.s * 0.01 + r.lane * 3) * 22;
        r.x += (tx - r.x) * Math.min(1, dt * 3);
        // collision with player
        const dy = (r.s - player.s);
        if (Math.abs(dy) < 62 && Math.abs(r.x - player.x) < 48) {
          const push = Math.sign(player.x - r.x) || 1;
          player.x += push * 140 * dt * 4; r.x -= push * 60 * dt * 4;
          player.speed *= 0.985; shake = Math.max(shake, 7);
          P.burst((player.x + r.x) / 2, H - 100 - dy * 0.5, 5, ['#fbbf24', '#f87171', '#ffffff'], 160, 240, 2.6);
          audio.beep(140, 0.06, 'sawtooth', 0.03);
        }
      }
      shake = Math.max(0, shake - dt * 22);
      for (const m of marks) m.a -= dt * 0.05;
      marks = marks.filter((m) => m.a > 0 && m.s > player.s - 900);

      if (player.s >= c.total && mode === 'race') {
        finishTime = raceT;
        finishPos = 1 + rivals.filter((r) => r.s >= c.total).length;
        lastScore = Math.max(0, Math.round((5 - finishPos) * 1000 + Math.max(0, 120 - finishTime) * 40));
        bestScore.submit('nitro-street', lastScore);
        const bt = bestTime(courseIdx);
        newBestTime = bt === 0 || finishTime < bt;
        if (newBestTime) saveNum(`gv-nitro-bt-${courseIdx}`, Number(finishTime.toFixed(2)));
        justUnlocked = false;
        if (courseIdx + 1 >= unlocked && courseIdx + 1 < COURSES.length) {
          unlocked = courseIdx + 2; justUnlocked = true; saveNum('gv-nitro-unlock', unlocked);
        }
        hooks.onScore(lastScore);
        hooks.onEnd(lastScore);
        mode = 'done'; fireT = finishPos === 1 ? 2.2 : 0.7; fnext = 0.1;
        audio.chord(finishPos === 1 ? [523, 659, 784, 1046, 1318] : [392, 494, 587]);
      }
      P.update(dt);
    }

    /* ---------- drawing ---------- */
    function car(x: number, y: number, color: string, accent: string, isPlayer: boolean, scale = 1, style = 0) {
      const bw = style === 1 ? 22 : style === 2 ? 16 : 19;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.fillStyle = 'rgba(0,0,0,.4)';
      ctx.beginPath(); ctx.ellipse(0, 6, bw + 7, 34, 0, 0, Math.PI * 2); ctx.fill();
      const g = ctx.createLinearGradient(-bw, -34, bw, 34);
      g.addColorStop(0, color); g.addColorStop(0.5, accent); g.addColorStop(1, color);
      ctx.fillStyle = g;
      rr(ctx, -bw, -34, bw * 2, 68, style === 1 ? 8 : 10); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1.2;
      rr(ctx, -bw, -34, bw * 2, 68, style === 1 ? 8 : 10); ctx.stroke();
      // racing stripe for the hatch, hood pins for the muscle
      if (style === 2) {
        ctx.fillStyle = 'rgba(255,255,255,.35)';
        ctx.fillRect(-2.5, -34, 5, 68);
      } else if (style === 1) {
        ctx.fillStyle = 'rgba(255,255,255,.3)';
        ctx.fillRect(-bw + 4, -30, 3, 10); ctx.fillRect(bw - 7, -30, 3, 10);
      }
      // cockpit
      ctx.fillStyle = '#0f172a';
      rr(ctx, -bw * 0.62, -14, bw * 1.24, 26, 7); ctx.fill();
      const wg = ctx.createLinearGradient(0, -14, 0, 2);
      wg.addColorStop(0, 'rgba(165,243,252,.9)'); wg.addColorStop(1, 'rgba(15,23,42,.2)');
      ctx.fillStyle = wg;
      rr(ctx, -bw * 0.58, -13, bw * 1.16, 13, 5); ctx.fill();
      // spoiler
      ctx.fillStyle = accent;
      rr(ctx, -(bw + 2), 26, (bw + 2) * 2, style === 1 ? 9 : 7, 3); ctx.fill();
      // lights
      ctx.fillStyle = isPlayer ? '#fef9c3' : '#fecaca';
      ctx.shadowColor = isPlayer ? '#fef08a' : '#ef4444'; ctx.shadowBlur = 9;
      rr(ctx, -bw + 4, -34, 9, 4, 2); ctx.fill(); rr(ctx, bw - 13, -34, 9, 4, 2); ctx.fill();
      ctx.fillStyle = '#ef4444'; ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 10;
      rr(ctx, -bw + 4, 30, 9, 4, 2); ctx.fill(); rr(ctx, bw - 13, 30, 9, 4, 2); ctx.fill();
      ctx.shadowBlur = 0;
      // wheels
      ctx.fillStyle = '#0b0f19';
      rr(ctx, -(bw + 5), -24, 6, 16, 3); ctx.fill(); rr(ctx, bw - 1, -24, 6, 16, 3); ctx.fill();
      rr(ctx, -(bw + 5), 10, 6, 16, 3); ctx.fill(); rr(ctx, bw - 1, 10, 6, 16, 3); ctx.fill();
      ctx.restore();
    }

    function world() {
      const c = co();
      const sky = ctx.createLinearGradient(0, 0, 0, H * 0.5);
      sky.addColorStop(0, c.sky[0]); sky.addColorStop(1, c.sky[1]);
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H * 0.5);
      drawStars(ctx, stars, time, c.weather === 'rain' ? 0.25 : 0.8);
      // suspension bridge (circuit 2)
      if (c.bridge) {
        const off = (player.s * 0.06) % 1680;
        for (let i = 0; i < 3; i++) {
          const bx = ((i * 840 - off) % 1680 + 1680) % 1680 - 240;
          ctx.fillStyle = '#0c2038';
          ctx.fillRect(bx, H * 0.5 - 190, 26, 190);
          ctx.fillRect(bx + 150, H * 0.5 - 190, 26, 190);
          ctx.strokeStyle = 'rgba(56,189,248,.35)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(bx - 160, H * 0.5 - 26);
          ctx.quadraticCurveTo(bx + 13, H * 0.5 - 150, bx + 176, H * 0.5 - 26); ctx.stroke();
          for (let h = 0; h < 7; h++) {
            const hx = bx - 120 + h * 52;
            const hy = H * 0.5 - 26 - Math.sin((h / 6) * Math.PI) * 108;
            ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx, H * 0.5 - 26); ctx.stroke();
          }
          ctx.fillStyle = 'rgba(56,189,248,.6)';
          ctx.fillRect(bx + 8, H * 0.5 - 196, 10, 6);
          ctx.fillRect(bx + 158, H * 0.5 - 196, 10, 6);
        }
      }
      // skyline
      ctx.fillStyle = c.bld;
      for (let i = 0; i < 14; i++) {
        const bx = (i * 120 - (player.s * 0.05) % 1680 + 1680) % 1680 - 120;
        const bh = (c.bridge ? 44 : 60) + ((i * 37) % 90);
        ctx.fillRect(bx, H * 0.5 - bh, 80, bh);
        ctx.fillStyle = 'rgba(34,211,238,.25)';
        ctx.fillRect(bx + 8, H * 0.5 - bh + 8, 64, 2);
        ctx.fillStyle = c.bld;
      }
      ctx.fillStyle = '#0a0618'; ctx.fillRect(0, H * 0.5, W, H * 0.5);

      ctx.save();
      if (shake > 0.3) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      // road strips
      const step = 12;
      for (let y = H; y > H * 0.42; y -= step) {
        const k = (y - H * 0.42) / (H * 0.58);       // 0 horizon → 1 bottom
        const s = player.s + (1 - k) * 900;
        const cx = curve(s) * (0.35 + 0.65 * k) + (W / 2) * (1 - (0.35 + 0.65 * k));
        const w = ROAD_W * (0.22 + 0.78 * k);
        const band = Math.floor(s / 90) % 2 === 0;
        ctx.fillStyle = band ? '#1f2430' : '#232936';
        ctx.fillRect(cx - w / 2, y - step, w, step + 1);
        // rumble edges
        ctx.fillStyle = band ? '#e11d48' : '#f8fafc';
        ctx.fillRect(cx - w / 2 - 8 * k, y - step, 8 * k + 2, step + 1);
        ctx.fillRect(cx + w / 2 - 2, y - step, 8 * k + 2, step + 1);
        // lane dashes
        if (Math.floor(s / 60) % 2 === 0) {
          ctx.fillStyle = 'rgba(250,250,250,.75)';
          ctx.fillRect(cx - w / 6 - 2 * k, y - step, 4 * k + 1, step + 1);
          ctx.fillRect(cx + w / 6 - 2 * k, y - step, 4 * k + 1, step + 1);
        }
        // wet sheen in the storm
        if (c.weather === 'rain' && band) {
          ctx.fillStyle = 'rgba(129,140,248,.05)';
          ctx.fillRect(cx - w / 2, y - step, w, step + 1);
        }
      }
      // skid marks
      for (const m of marks) {
        const { rel, k, y } = proj(m.s);
        if (rel < -80 || rel > 900) continue;
        const mx = m.x * (0.35 + 0.65 * k) + (W / 2) * (1 - (0.35 + 0.65 * k));
        ctx.fillStyle = `rgba(8,8,12,${m.a * k})`;
        ctx.fillRect(mx - 3 * k - 0.5, y - 2, 6 * k + 1, 4);
      }
      // street-light pools on the asphalt
      for (const p of props) {
        if (p.kind !== 3) continue;
        const { rel, k, y, cx, w } = proj(p.s);
        if (rel < -80 || rel > 900) continue;
        const x = cx + p.side * (w / 2 + 20 * k);
        ctx.fillStyle = 'rgba(253,230,138,.10)';
        ctx.beginPath(); ctx.ellipse(x, y, 46 * k + 6, 12 * k + 2, 0, 0, Math.PI * 2); ctx.fill();
      }
      // roadside neon props
      for (const p of props) {
        const { rel, k, y, cx, w } = proj(p.s);
        if (rel < -80 || rel > 900) continue;
        const x = cx + p.side * (w / 2 + 34 * k + 14);
        const sc = 0.35 + 0.75 * k;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(sc, sc);
        if (p.kind === 0) { // neon pylon
          ctx.fillStyle = '#1e293b'; ctx.fillRect(-4, -70, 8, 70);
          ctx.fillStyle = '#22d3ee'; ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 14;
          ctx.fillRect(-10, -84, 20, 16); ctx.shadowBlur = 0;
        } else if (p.kind === 1) { // palm
          ctx.strokeStyle = '#4c1d95'; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(6, -40, 2, -64); ctx.stroke();
          ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 4;
          for (let a = 0; a < 5; a++) { const ang = -Math.PI / 2 + (a - 2) * 0.55; ctx.beginPath(); ctx.moveTo(2, -64); ctx.quadraticCurveTo(2 + Math.cos(ang) * 22, -64 + Math.sin(ang) * 16, 2 + Math.cos(ang) * 34, -64 + Math.sin(ang) * 26 + 8); ctx.stroke(); }
        } else if (p.kind === 2) { // billboard
          ctx.fillStyle = '#0f172a'; rr(ctx, -18, -92, 36, 26, 5); ctx.fill();
          ctx.strokeStyle = '#f472b6'; ctx.lineWidth = 2; ctx.shadowColor = '#f472b6'; ctx.shadowBlur = 12;
          rr(ctx, -18, -92, 36, 26, 5); ctx.stroke(); ctx.shadowBlur = 0;
          ctx.fillStyle = '#334155'; ctx.fillRect(-3, -66, 6, 66);
        } else { // street light
          ctx.fillStyle = '#1e293b'; ctx.fillRect(-3, -78, 6, 78);
          ctx.fillRect(-3, -78, 16, 3);
          ctx.fillStyle = '#fde68a'; ctx.shadowColor = '#fde68a'; ctx.shadowBlur = 12;
          ctx.beginPath(); ctx.arc(13, -75, 4, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
        }
        ctx.restore();
      }
      // finish line
      const frel = c.total - player.s;
      if (frel > -60 && frel < 900) {
        const { k, y, cx, w } = proj(c.total);
        const sq = 10 * (0.3 + 0.7 * k);
        for (let i = 0; i < Math.floor(w / sq); i++) for (let j = 0; j < 2; j++) {
          ctx.fillStyle = (i + j) % 2 ? '#f8fafc' : '#0b0f19';
          ctx.fillRect(cx - w / 2 + i * sq, y - sq * 2 + j * sq, sq, sq);
        }
      }
      // cars (far to near)
      const all = [...rivals, player].sort((a, b) => b.s - a.s);
      for (const cc of all) {
        const rel = cc.s - player.s;
        const y = H - 96 - rel * 0.55;
        if (y < H * 0.4 || y > H + 80) continue;
        const scale = cc.isPlayer ? 1 : Math.max(0.42, 0.55 + 0.45 * ((y - H * 0.42) / (H * 0.58)));
        car(cc.x, y, cc.color, cc.accent, !!cc.isPlayer, scale, cc.style);
      }
      // boost speed lines
      if (boosting) {
        ctx.save();
        ctx.strokeStyle = 'rgba(103,232,249,.16)'; ctx.lineWidth = 2;
        const vx = W / 2, vy = H * 0.44;
        for (let i = 0; i < 16; i++) {
          const ang = (i / 16) * Math.PI * 2 + time * 3;
          ctx.beginPath();
          ctx.moveTo(vx + Math.cos(ang) * 170, vy + Math.sin(ang) * 90);
          ctx.lineTo(vx + Math.cos(ang) * 560, vy + Math.sin(ang) * 300);
          ctx.stroke();
        }
        ctx.restore();
      }
      P.draw(ctx);
      ctx.restore();
      // rain in front of everything (circuit 3)
      if (c.weather === 'rain') {
        ctx.strokeStyle = 'rgba(196,181,253,.4)'; ctx.lineWidth = 1.4;
        for (const d of drops) { ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + 4, d.y + d.l); ctx.stroke(); }
      }
    }

    function hud() {
      const c = co();
      const pos = 1 + rivals.filter((r) => r.s > player.s).length;
      glowText(ctx, `P${pos}`, 44, 40, 30, pos === 1 ? '#fbbf24' : '#e2e8f0', 14, 'left');
      plainText(ctx, `${Math.round(player.speed * 0.42)} km/h`, 20, 72, 15, '#94a3b8', 'left', 700);
      plainText(ctx, `TIME ${raceT.toFixed(1)}s`, W - 20, 30, 15, '#e2e8f0', 'right', 800);
      plainText(ctx, `CIRCUIT ${courseIdx + 1}/${COURSES.length} · ${c.name}`, W / 2, 46, 12, '#cbd5e1', 'center', 800);
      // progress
      const bw = 240, bx = W / 2 - bw / 2;
      ctx.fillStyle = 'rgba(148,163,184,.22)'; rr(ctx, bx, 20, bw, 10, 5); ctx.fill();
      ctx.fillStyle = '#22d3ee'; rr(ctx, bx, 20, bw * Math.min(1, player.s / c.total), 10, 5); ctx.fill();
      for (const r of rivals) {
        ctx.fillStyle = r.color;
        ctx.beginPath(); ctx.arc(bx + bw * Math.min(1, r.s / c.total), 25, 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(bx + bw * Math.min(1, player.s / c.total), 25, 5, 0, Math.PI * 2); ctx.fill();
      // nitro gauge
      plainText(ctx, 'NITRO', 20, H - 26, 11, '#67e8f9', 'left', 800);
      ctx.fillStyle = 'rgba(148,163,184,.22)'; rr(ctx, 70, H - 32, 130, 12, 6); ctx.fill();
      const ng = ctx.createLinearGradient(70, 0, 200, 0);
      ng.addColorStop(0, '#22d3ee'); ng.addColorStop(1, '#a855f7');
      ctx.fillStyle = ng; rr(ctx, 70, H - 32, 130 * (nitro / 100), 12, 6); ctx.fill();
      ctx.save();
      ctx.fillStyle = boosting ? 'rgba(34,211,238,.4)' : 'rgba(15,23,42,.6)';
      rr(ctx, W - 92, H - 92, 72, 52, 12); ctx.fill();
      ctx.strokeStyle = boosting ? '#22d3ee' : 'rgba(34,211,238,.5)'; ctx.lineWidth = 2;
      ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = boosting ? 18 : 6;
      rr(ctx, W - 92, H - 92, 72, 52, 12); ctx.stroke(); ctx.shadowBlur = 0;
      plainText(ctx, 'BOOST', W - 56, H - 66, 14, boosting ? '#ffffff' : '#67e8f9', 'center', 800);
      ctx.restore();
      if (boosting) glowText(ctx, 'BOOST!', W / 2, H - 40, 22, '#22d3ee', 16);
      const bt = bestTime(courseIdx);
      plainText(ctx, bt ? `BEST TIME ${bt.toFixed(2)}s` : 'BEST TIME —', W - 20, H - 44, 11, 'rgba(226,232,240,.6)', 'right', 700);
      plainText(ctx, `BEST ${best}`, W - 20, H - 26, 11, 'rgba(226,232,240,.6)', 'right', 700);
    }

    function title() {
      world();
      overlayPanel(ctx, W / 2 - 260, H / 2 - 160, 520, 320);
      glowText(ctx, 'NITRO STREET', W / 2, H / 2 - 126, 40, '#22d3ee', 24);
      plainText(ctx, 'Championship of 3 night circuits — win your way through, or race what you unlocked.', W / 2, H / 2 - 92, 13, '#cbd5e1');
      COURSES.forEach((c2, i) => {
        const R = rowRects[i];
        const locked = i >= unlocked;
        const bt = bestTime(i);
        ctx.fillStyle = locked ? 'rgba(30,41,59,.55)' : 'rgba(15,23,42,.78)';
        rr(ctx, R.x, R.y, R.w, R.h, 10); ctx.fill();
        ctx.strokeStyle = locked ? 'rgba(100,116,139,.5)' : c2.accent; ctx.lineWidth = 1.5;
        rr(ctx, R.x, R.y, R.w, R.h, 10); ctx.stroke();
        plainText(ctx, `${i + 1}. ${c2.name} — ${(c2.total / 1000).toFixed(0)} km`, R.x + 16, R.y + 14, 15, locked ? '#64748b' : '#e2e8f0', 'left', 800);
        plainText(ctx, locked ? `LOCKED — finish circuit ${i}` : `BEST ${bt ? `${bt.toFixed(2)}s` : '—'}`, R.x + R.w - 16, R.y + 14, 12, locked ? '#94a3b8' : '#fbbf24', 'right', 700);
        if (locked) {
          // padlock drawn with shapes (no emoji fonts in some browsers)
          ctx.fillStyle = '#94a3b8';
          rr(ctx, R.x + 16 + 150, R.y + 22, 12, 9, 2); ctx.fill();
          ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(R.x + 16 + 156, R.y + 22, 4, Math.PI, 0); ctx.stroke();
        } else if (Math.sin(time * 4 + i) > 0.2) {
          plainText(ctx, '▸ RACE', R.x + R.w / 2 + 60, R.y + 14, 12, c2.accent, 'center', 800);
        }
      });
      glowText(ctx, Math.sin(time * 4) > 0 ? 'TAP A CIRCUIT TO RACE (OR PRESS 1–3)' : '· · ·', W / 2, H / 2 + 96, 14, '#f472b6', 12);
      plainText(ctx, '← → or A/D steer · ↓ brake · hold N or the BOOST pad for nitro', W / 2, H / 2 + 120, 12, '#94a3b8');
      plainText(ctx, CREDIT, W / 2, H / 2 + 146, 11, 'rgba(148,163,184,.8)');
    }

    function donePanel() {
      const c = co();
      overlayPanel(ctx, W / 2 - 240, H / 2 - 130, 480, 260);
      glowText(ctx, finishPos === 1 ? 'VICTORY!' : `FINISHED P${finishPos}`, W / 2, H / 2 - 86, 38, finishPos === 1 ? '#fbbf24' : '#e2e8f0', 24);
      plainText(ctx, `Circuit ${courseIdx + 1}/${COURSES.length} — ${c.name}`, W / 2, H / 2 - 48, 15, '#94a3b8', 'center', 800);
      plainText(ctx, `Time ${finishTime.toFixed(2)}s${newBestTime ? ' — NEW BEST TIME!' : ''} · Score ${lastScore}`, W / 2, H / 2 - 20, 17, newBestTime ? '#fbbf24' : '#e2e8f0', 'center', 800);
      if (justUnlocked) glowText(ctx, `CIRCUIT ${courseIdx + 2} UNLOCKED — ${COURSES[courseIdx + 1].name}`, W / 2, H / 2 + 12, 16, '#34d399', 12);
      else plainText(ctx, finishPos === 1 ? 'Champion of the street.' : 'Push the nitro earlier next lap.', W / 2, H / 2 + 12, 14, '#94a3b8');
      const canNext = courseIdx + 1 < unlocked && courseIdx + 1 < COURSES.length;
      glowText(ctx, Math.sin(time * 4) > 0 ? (canNext ? 'TAP → NEXT CIRCUIT' : 'TAP FOR CIRCUIT MENU') : '· · ·', W / 2, H / 2 + 52, 15, '#22d3ee', 12);
      plainText(ctx, `Best score ${best}`, W / 2, H / 2 + 80, 12, 'rgba(226,232,240,.7)');
      plainText(ctx, CREDIT, W / 2, H / 2 + 106, 11, 'rgba(148,163,184,.8)');
    }

    const loop = rafLoop((dt) => {
      if (paused) return;
      time += dt;
      if (mode === 'count') {
        count -= dt;
        world(); hud();
        const n = Math.ceil(count);
        if (count > 0) glowText(ctx, String(n), W / 2, H / 2 - 30, 72, '#fbbf24', 30);
        else { glowText(ctx, 'GO!', W / 2, H / 2 - 30, 72, '#34d399', 30); if (mode === 'count') { mode = 'race'; audio.beep(880, 0.3, 'square', 0.05); } }
        if (Math.floor(count + dt) !== Math.floor(count) && count > 0) audio.beep(440, 0.12, 'square', 0.04);
        return;
      }
      if (mode === 'race') physics(dt);
      if (mode === 'done') {
        fireT -= dt; fnext -= dt;
        if (fireT > 0 && fnext <= 0) {
          fnext = 0.28;
          P.burst(W * 0.15 + Math.random() * W * 0.7, 60 + Math.random() * 140, 26, ['#fbbf24', '#f472b6', '#22d3ee', '#a855f7', '#ffffff'], 220, 200, 3);
          audio.beep(600 + Math.random() * 600, 0.1, 'triangle', 0.03);
        }
        P.update(dt);
      }
      if (co().weather === 'rain') {
        for (const d of drops) { d.y += d.v * dt; d.x -= 180 * dt; if (d.y > H) { d.y = -10; d.x = Math.random() * W; } if (d.x < -10) d.x = W + 8; }
      }
      if (mode === 'title') { title(); return; }
      world();
      hud();
      if (mode === 'done') donePanel();
    });

    /* ---------- input ---------- */
    const pickCourse = (i: number) => {
      if (i < 0 || i >= COURSES.length) return;
      if (i < unlocked) reset(i);
      else audio.beep(160, 0.15, 'sawtooth', 0.04);
    };
    const advance = () => {
      if (mode === 'done') {
        if (courseIdx + 1 < unlocked && courseIdx + 1 < COURSES.length) reset(courseIdx + 1);
        else mode = 'title';
      } else if (mode === 'title') {
        reset(Math.min(unlocked, COURSES.length) - 1);
      }
    };
    const kd = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.brake = true;
      if (e.code === 'KeyN' || e.code === 'ShiftLeft') (keys as KeysExt).nitro = true;
      if (mode === 'title' && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) pickCourse(Number(e.code.slice(5)) - 1);
      if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); advance(); }
      if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    };
    const ku = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.brake = false;
      if (e.code === 'KeyN' || e.code === 'ShiftLeft') (keys as KeysExt).nitro = false;
    };
    let touchSteer: 'left' | 'right' | null = null;
    const pd = (e: PointerEvent) => {
      audio.unlock();
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (W / rect.width);
      const y = (e.clientY - rect.top) * (H / rect.height);
      if (mode === 'title') {
        for (let i = 0; i < rowRects.length; i++) {
          const R = rowRects[i];
          if (x >= R.x && x <= R.x + R.w && y >= R.y && y <= R.y + R.h) { pickCourse(i); return; }
        }
        return;
      }
      if (mode === 'done') { advance(); return; }
      if (x / W > 0.78 && y / H > 0.78) { (keys as KeysExt).nitro = true; return; }
      touchSteer = x / W < 0.5 ? 'left' : 'right';
      keys[touchSteer] = true;
    };
    const pu = () => {
      (keys as KeysExt).nitro = false;
      if (touchSteer) { keys[touchSteer] = false; touchSteer = null; }
    };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    canvas.addEventListener('pointerdown', pd);
    canvas.addEventListener('pointerup', pu);
    canvas.addEventListener('pointerleave', pu);

    return {
      restart() { reset(courseIdx); },
      stop() {
        loop.stop();
        window.removeEventListener('keydown', kd);
        window.removeEventListener('keyup', ku);
        canvas.removeEventListener('pointerdown', pd);
        canvas.removeEventListener('pointerup', pu);
        canvas.removeEventListener('pointerleave', pu);
      },
      pause() { paused = !paused; }
    };
  }
};
export default engine;
