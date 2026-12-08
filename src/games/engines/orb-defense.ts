import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Orb Defense — original GameVerse Studio lane tower-defense.
   Place prism towers on sockets, waves of void mites march the path,
   sell/upgrade between waves, combo on multi-kills. Headless-safe canvas/fx. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Mite = { x: number; y: number; hp: number; maxHp: number; slow: number; alive: boolean; _d: number };
type Tower = { i: number; lvl: number; cd: number };
type Shot = { x: number; y: number; tx: number; ty: number; t: number; dmg: number; target: number };

// Path waypoints (left → right serpentine)
const PATH: { x: number; y: number }[] = [
  { x: -30, y: 120 },
  { x: 140, y: 120 },
  { x: 140, y: 240 },
  { x: 360, y: 240 },
  { x: 360, y: 100 },
  { x: 560, y: 100 },
  { x: 560, y: 320 },
  { x: 760, y: 320 },
  { x: 830, y: 320 }
];

// Build sockets (off-path)
const SOCKETS: { x: number; y: number }[] = [
  { x: 80, y: 200 }, { x: 200, y: 70 }, { x: 220, y: 300 }, { x: 300, y: 160 },
  { x: 420, y: 180 }, { x: 460, y: 50 }, { x: 500, y: 360 }, { x: 640, y: 160 },
  { x: 680, y: 380 }, { x: 720, y: 240 }
];

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let mites: Mite[] = [];
    let towers: Tower[] = [];
    let shots: Shot[] = [];
    let gold = 120, lives = 15, wave = 0, score = 0, best = bestScore.get('orb-defense');
    let toSpawn = 0, spawnT = 0, betweenT = 3;
    let selected = -1; // selected socket
    let paused = false, ended = false, started = false;
    let elapsed = 0, shake = 0, combo = 0, comboT = 0;
    let sparks: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const TOWER_COST = 50;
    const UP_COST = (t: Tower) => 35 + t.lvl * 30;

    const pathLen = (() => {
      let L = 0;
      for (let i = 1; i < PATH.length; i++) L += Math.hypot(PATH[i].x - PATH[i - 1].x, PATH[i].y - PATH[i - 1].y);
      return L;
    })();
    const distAlong = (d: number) => {
      let rem = d;
      for (let i = 1; i < PATH.length; i++) {
        const seg = Math.hypot(PATH[i].x - PATH[i - 1].x, PATH[i].y - PATH[i - 1].y);
        if (rem <= seg) {
          const t = rem / seg;
          return {
            x: PATH[i - 1].x + (PATH[i].x - PATH[i - 1].x) * t,
            y: PATH[i - 1].y + (PATH[i].y - PATH[i - 1].y) * t
          };
        }
        rem -= seg;
      }
      return { ...PATH[PATH.length - 1] };
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 30;
        sparks.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35, col });
      }
      if (sparks.length > 140) sparks.splice(0, sparks.length - 140);
    };

    const spawnWave = () => {
      wave++;
      toSpawn = 6 + wave * 3;
      spawnT = 0.3;
      betweenT = 0;
      audio.chord([392, 494, 587], 0.1, 'triangle', 0.04);
      hooks.onScore(score);
    };

    const reset = () => {
      mites = []; towers = []; shots = [];
      gold = 120; lives = 15; wave = 0; score = 0;
      toSpawn = 0; spawnT = 0; betweenT = 3;
      selected = -1;
      paused = false; ended = false; started = false;
      elapsed = 0; shake = 0; combo = 0; comboT = 0;
      sparks = [];
      hooks.onScore(0);
    };

    const die = () => {
      ended = true;
      audio.chord([330, 262, 196], 0.22, 'sawtooth', 0.05);
      if (score > best) { best = score; bestScore.submit('orb-defense', score); }
      hooks.onEnd(score);
    };

    const towerAt = (i: number) => towers.find((t) => t.i === i);

    const onPointer = (e: PointerEvent) => {
      if (e.type !== 'pointerdown') return;
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || W);
      const py = ((e.clientY - rect.top) * H) / (rect.height || H);

      // bottom action bar
      if (py > H - 56) {
        if (px < 160) { // build
          if (selected >= 0 && !towerAt(selected) && gold >= TOWER_COST) {
            gold -= TOWER_COST;
            towers.push({ i: selected, lvl: 1, cd: 0 });
            audio.beep(520, 0.1, 'triangle', 0.05, 780);
            burst(SOCKETS[selected].x, SOCKETS[selected].y, '#22d3ee', 12);
          }
        } else if (px < 320) { // upgrade
          const t = selected >= 0 ? towerAt(selected) : undefined;
          if (t && t.lvl < 4 && gold >= UP_COST(t)) {
            gold -= UP_COST(t);
            t.lvl++;
            audio.beep(660, 0.1, 'sine', 0.05, 990);
            burst(SOCKETS[t.i].x, SOCKETS[t.i].y, '#fde047', 14);
          }
        } else if (px < 460) { // next wave early
          if (betweenT > 0 && toSpawn === 0) betweenT = 0;
        }
        return;
      }

      // pick socket
      let hit = -1;
      for (let i = 0; i < SOCKETS.length; i++) {
        const s = SOCKETS[i];
        if ((px - s.x) ** 2 + (py - s.y) ** 2 < 30 * 30) { hit = i; break; }
      }
      selected = hit;
      if (hit >= 0 && towerAt(hit)) audio.beep(400, 0.05, 'square', 0.03);
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === ' ' && betweenT > 0 && toSpawn === 0) betweenT = 0;
      const n = Number(e.key);
      if (n >= 1 && n <= 9) selected = n - 1;
      if (e.key === 'b' && selected >= 0 && !towerAt(selected) && gold >= TOWER_COST) {
        gold -= TOWER_COST;
        towers.push({ i: selected, lvl: 1, cd: 0 });
        audio.beep(520, 0.1, 'triangle', 0.05, 780);
      }
      if (e.key === 'u') {
        const t = selected >= 0 ? towerAt(selected) : undefined;
        if (t && t.lvl < 4 && gold >= UP_COST(t)) {
          gold -= UP_COST(t);
          t.lvl++;
          audio.beep(660, 0.1, 'sine', 0.05, 990);
        }
      }
    };
    canvas.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (comboT > 0) { comboT -= dt; if (comboT <= 0) combo = 0; }

        // wave flow
        if (toSpawn > 0) {
          spawnT -= dt;
          if (spawnT <= 0) {
            const hp = 40 + wave * 22;
            mites.push({ x: PATH[0].x, y: PATH[0].y, hp, maxHp: hp, slow: 0, alive: true, _d: 0 });
            toSpawn--;
            spawnT = Math.max(0.25, 0.7 - wave * 0.02);
          }
        } else if (mites.length === 0) {
          betweenT -= dt;
          if (betweenT <= 0) spawnWave();
        }

        // mites move
        let dist = 0;
        for (const m of mites) {
          if (!m.alive) continue;
          const spd = (70 + wave * 4) * (m.slow > 0 ? 0.55 : 1);
          if (m.slow > 0) m.slow -= dt;
          dist = spd * dt;
          m._d += dist;
          const pos = distAlong(m._d);
          m.x = pos.x; m.y = pos.y;
          if (m._d >= pathLen) {
            m.alive = false;
            lives--;
            shake = 8;
            audio.beep(180, 0.12, 'sawtooth', 0.05, 90);
            hooks.onScore(score);
            if (lives <= 0) die();
          }
        }
        mites = mites.filter((m) => m.alive);

        // towers fire
        for (const t of towers) {
          t.cd -= dt;
          if (t.cd > 0) continue;
          const s = SOCKETS[t.i];
          const range = 90 + t.lvl * 18;
          let target: Mite | null = null;
          let maxProg = -1;
          for (const m of mites) {
            if (!m.alive) continue;
            const d = Math.hypot(m.x - s.x, m.y - s.y);
            if (d <= range && m._d > maxProg) {
              maxProg = m._d;
              target = m;
            }
          }
          if (target) {
            t.cd = Math.max(0.25, 0.7 - t.lvl * 0.1);
            shots.push({ x: s.x, y: s.y, tx: target.x, ty: target.y, t: 0, dmg: 14 + t.lvl * 10, target: -1 });
            // store target reference via index rebuild — use homing to last pos
            audio.beep(700 + t.lvl * 60, 0.04, 'square', 0.025);
          }
        }

        // shots travel
        for (const sh of shots) {
          sh.t += dt * 6;
          const target = mites.find((m) => m.alive && Math.hypot(m.x - sh.tx, m.y - sh.ty) < 40);
          if (target) { sh.tx = target.x; sh.ty = target.y; }
          sh.x += (sh.tx - sh.x) * Math.min(1, dt * 8);
          sh.y += (sh.ty - sh.y) * Math.min(1, dt * 8);
          if (Math.hypot(sh.tx - sh.x, sh.ty - sh.y) < 8 || sh.t > 1.5) {
            sh.t = 99;
            // hit nearest within 20
            for (const m of mites) {
              if (!m.alive) continue;
              if (Math.hypot(m.x - sh.x, m.y - sh.y) < 22) {
                m.hp -= sh.dmg;
                m.slow = 0.4;
                if (m.hp <= 0) {
                  m.alive = false;
                  gold += 8 + wave;
                  score += 10 + wave;
                  combo++;
                  comboT = 2;
                  score += Math.min(20, combo * 2);
                  audio.beep(560 + Math.min(combo, 10) * 30, 0.05, 'triangle', 0.04);
                  burst(m.x, m.y, '#a855f7', 10);
                  hooks.onScore(score);
                }
                break;
              }
            }
          }
        }
        shots = shots.filter((s) => s.t < 99);
        mites = mites.filter((m) => m.alive);

        // wave clear bonus
        if (wave > 0 && toSpawn === 0 && mites.length === 0 && betweenT > 0 && betweenT > 2.9) {
          gold += 25 + wave * 5;
          score += 50 * wave;
          hooks.onScore(score);
        }

        for (const sp of sparks) { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 160 * dt; sp.life -= dt; }
        sparks = sparks.filter((sp) => sp.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#050816');
        bg.addColorStop(1, '#12102e');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // path
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(148,163,184,.25)';
        ctx.lineWidth = 36;
        ctx.beginPath();
        PATH.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();
        ctx.strokeStyle = 'rgba(56,189,248,.2)';
        ctx.lineWidth = 28;
        ctx.stroke();

        // sockets
        for (let i = 0; i < SOCKETS.length; i++) {
          const s = SOCKETS[i];
          const t = towerAt(i);
          const isSel = selected === i;
          ctx.strokeStyle = isSel ? '#fde047' : t ? '#22d3ee' : 'rgba(148,163,184,.5)';
          ctx.lineWidth = isSel ? 3 : 2;
          ctx.beginPath(); ctx.arc(s.x, s.y, 24, 0, Math.PI * 2); ctx.stroke();
          if (!t) {
            ctx.fillStyle = 'rgba(148,163,184,.15)';
            ctx.fill();
            if (isSel && gold >= TOWER_COST) {
              ctx.fillStyle = '#94a3b8';
              ctx.font = '11px system-ui, sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('B', s.x, s.y);
            }
          } else {
            const g = ctx.createRadialGradient(s.x, s.y, 4, s.x, s.y, 22);
            g.addColorStop(0, '#e0f2fe');
            g.addColorStop(0.4, '#22d3ee');
            g.addColorStop(1, '#0ea5e9');
            ctx.fillStyle = g;
            ctx.shadowColor = '#22d3ee';
            ctx.shadowBlur = 14;
            ctx.beginPath(); ctx.arc(s.x, s.y, 16 + t.lvl * 2, 0, Math.PI * 2); ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 11px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(t.lvl), s.x, s.y);
          }
        }

        // mites
        for (const m of mites) {
          const r = 10 + (m.maxHp > 80 ? 4 : 0);
          ctx.fillStyle = '#a855f7';
          ctx.shadowColor = '#a855f7';
          ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.arc(m.x, m.y, r, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
          // hp bar
          ctx.fillStyle = 'rgba(15,23,42,.8)';
          ctx.fillRect(m.x - 14, m.y - r - 8, 28, 4);
          ctx.fillStyle = m.hp / m.maxHp > 0.4 ? '#34d399' : '#f43f5e';
          ctx.fillRect(m.x - 14, m.y - r - 8, 28 * Math.max(0, m.hp / m.maxHp), 4);
        }

        // shots
        for (const sh of shots) {
          ctx.fillStyle = '#fde047';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 8;
          ctx.beginPath(); ctx.arc(sh.x, sh.y, 4, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
        }

        for (const sp of sparks) {
          ctx.globalAlpha = Math.max(0, sp.life / 0.35);
          ctx.fillStyle = sp.col;
          ctx.beginPath(); ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        // HUD
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`💰 ${gold}`, 16, 28);
        ctx.fillStyle = lives <= 5 ? '#f43f5e' : '#94a3b8';
        ctx.fillText(`♥ ${lives}`, 110, 28);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(`WAVE ${wave}${toSpawn > 0 ? ` (${toSpawn})` : betweenT > 0 ? ` · next ${Math.ceil(betweenT)}s` : ''}`, W / 2, 28);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#fde047';
        ctx.fillText(`SCORE ${score}`, W - 16, 28);
        if (combo > 1) {
          ctx.textAlign = 'right';
          ctx.font = '700 13px system-ui, sans-serif';
          ctx.fillText(`COMBO x${combo}`, W - 16, 48);
        }

        // action bar
        ctx.fillStyle = 'rgba(15,23,42,.92)';
        ctx.fillRect(0, H - 56, W, 56);
        ctx.strokeStyle = 'rgba(148,163,184,.3)';
        ctx.beginPath(); ctx.moveTo(0, H - 56); ctx.lineTo(W, H - 56); ctx.stroke();
        const barBtn = (x: number, w: number, label: string, col: string) => {
          ctx.fillStyle = 'rgba(30,41,59,.9)';
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(x, H - 46, w, 36, 8) : ctx.rect(x, H - 46, w, 36);
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = col;
          ctx.font = '700 13px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, x + w / 2, H - 28);
        };
        barBtn(16, 140, `BUILD $${TOWER_COST}`, '#22d3ee');
        barBtn(168, 140, 'UPGRADE', '#fde047');
        barBtn(320, 140, 'NEXT WAVE', '#a855f7');

        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 12, H - 62);
        ctx.restore();
      } else {
        ctx.fillStyle = '#12102e';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Gold: ${gold} Lives: ${lives} Wave: ${wave} Score: ${score}`, 20, 30);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 30;
        ctx.beginPath();
        PATH.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();
        ctx.fillStyle = '#a855f7';
        for (const m of mites) { ctx.beginPath(); ctx.arc(m.x, m.y, 10, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#22d3ee';
        for (const t of towers) {
          const s = SOCKETS[t.i];
          ctx.beginPath(); ctx.arc(s.x, s.y, 14, 0, Math.PI * 2); ctx.fill();
        }
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('ORB DEFENSE', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Tap a socket → BUILD · UPGRADE · survive 20 waves', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Defense Fallen — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `Reached wave ${wave} · Space / Restart` : 'Press P or Pause to resume', W / 2, H / 2 + 26);
      }
    });

    reset();
    return {
      restart: reset,
      stop() {
        loop.stop();
        canvas.removeEventListener('pointerdown', onPointer);
        window.removeEventListener('keydown', key);
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (action === 'jump') { if (!started) started = true; else if (betweenT > 0) betweenT = 0; }
      }
    };
  }
};
export default engine;
