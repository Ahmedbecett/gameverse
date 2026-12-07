import { setupCanvas, rafLoop, W, H, type EngineModule, type EngineHandle } from '../engine-types';
import { audio, bestScore, rr, glowText, plainText, Particles, starField, drawStars, overlayPanel, CREDIT } from '../fx';

/* Blade Blitz — Original Reflex Slicing Arcade by GameVerse Studio (Ahmed Becetti).
   Swipe or drag your neon katana trail across arcing energy prisms! Slice multiple
   orbs in a single stroke for +COMBO bonuses, shatter Golden Hyper-Cores for FRENZY
   showers, and never touch the crimson Void Bombs or drop 3 orbs! */

type Orb = {
  x: number; y: number; vx: number; vy: number; r: number;
  rot: number; vrot: number;
  kind: 'orb' | 'gold' | 'bomb';
  col: [string, string];
  sliced: boolean;
};

type Half = {
  x: number; y: number; vx: number; vy: number; r: number;
  rot: number; vrot: number; col: string; side: -1 | 1; life: number;
};

const ORB_COLORS: [string, string][] = [
  ['#38bdf8', '#0284c7'],
  ['#a855f7', '#7e22ce'],
  ['#10b981', '#059669'],
  ['#ec4899', '#be185d'],
  ['#f97316', '#c2410c']
];

const engine: EngineModule = {
  start(canvas, hooks): EngineHandle {
    const ctx = setupCanvas(canvas);
    const P = new Particles();
    const stars = starField(7731, 45, W, H);

    let orbs: Orb[] = [];
    let halves: Half[] = [];
    let trail: { x: number; y: number; life: number }[] = [];
    let floats: { x: number; y: number; txt: string; col: string; life: number }[] = [];
    let score = 0;
    let lives = 3;
    let best = bestScore.get('blade-blitz');
    let elapsed = 0;
    let spawnCd = 0.6;
    let frenzyT = 0;
    let strokeHits = 0;
    let strokeTimer = 0;
    let slicing = false;
    let paused = false;
    let ended = false;

    const reset = () => {
      orbs = []; halves = []; trail = []; floats = [];
      score = 0; lives = 3; elapsed = 0; spawnCd = 0.5; frenzyT = 0;
      strokeHits = 0; strokeTimer = 0; slicing = false;
      paused = false; ended = false;
      hooks.onScore(0);
    };

    const launchWave = () => {
      const n = frenzyT > 0 ? 3 : 1 + ((Math.random() * Math.min(4, 1.6 + elapsed * 0.04)) | 0);
      for (let i = 0; i < n; i++) {
        const sx = 95 + Math.random() * (W - 190);
        const tx = W * 0.25 + Math.random() * (W * 0.5);
        const vx = (tx - sx) * (0.7 + Math.random() * 0.35);
        const vy = -(470 + Math.random() * 115);
        const roll = Math.random();
        const kind: Orb['kind'] = frenzyT > 0 ? 'orb' : roll < 0.09 ? 'gold' : roll < 0.25 && elapsed > 4 ? 'bomb' : 'orb';
        const col: [string, string] = kind === 'gold' ? ['#fef08a', '#eab308'] : kind === 'bomb' ? ['#fda4af', '#e11d48'] : ORB_COLORS[(Math.random() * ORB_COLORS.length) | 0];
        orbs.push({
          x: sx, y: H + 26, vx, vy,
          r: kind === 'gold' ? 22 : 20,
          rot: Math.random() * 6.28,
          vrot: (Math.random() - 0.5) * 5,
          kind, col, sliced: false
        });
      }
      audio.beep(240, 0.05, 'sine', 0.02, 340);
    };

    const sliceAt = (px: number, py: number) => {
      trail.push({ x: px, y: py, life: 0.22 });
      if (trail.length > 28) trail.shift();
      if (trail.length < 2) return;
      const prev = trail[trail.length - 2];

      for (const o of orbs) {
        if (o.sliced) continue;
        // Check segment-to-circle distance
        const vx = px - prev.x, vy = py - prev.y;
        const wx = o.x - prev.x, wy = o.y - prev.y;
        const len2 = vx * vx + vy * vy || 1;
        const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / len2));
        const cx = prev.x + t * vx, cy = prev.y + t * vy;
        if (Math.hypot(o.x - cx, o.y - cy) <= o.r + 8) {
          o.sliced = true;
          if (o.kind === 'bomb') {
            P.burst(o.x, o.y, 45, ['#f43f5e', '#fde047', '#ffffff'], 280, 180, 4.5);
            audio.chord([180, 120, 80], 0.28, 'sawtooth', 0.06);
            lives = 0;
            ended = true;
            hooks.onEnd(score);
            return;
          }
          strokeHits++;
          strokeTimer = 0.22;
          let pts = o.kind === 'gold' ? 80 : 15;
          if (strokeHits >= 3) {
            pts += strokeHits * 15;
            floats.push({ x: o.x, y: o.y - 18, txt: `${strokeHits}x BLITZ! +${pts}`, col: '#fde047', life: 0.9 });
          } else if (o.kind === 'gold') {
            frenzyT = 5.5;
            floats.push({ x: o.x, y: o.y - 18, txt: 'HYPER FRENZY! +80', col: '#fde047', life: 1.1 });
            audio.chord([523, 659, 784, 1046], 0.18, 'triangle', 0.045);
          } else {
            floats.push({ x: o.x, y: o.y - 14, txt: `+${pts}`, col: o.col[0], life: 0.65 });
          }
          score += pts;
          if (score > best) { best = score; bestScore.submit('blade-blitz', score); }
          hooks.onScore(score);
          P.burst(o.x, o.y, 18, [o.col[0], o.col[1], '#ffffff'], 210, 260, 3.4);
          audio.beep(520 + Math.min(400, strokeHits * 75), 0.07, 'triangle', 0.04, 880);

          halves.push(
            { x: o.x - 6, y: o.y, vx: o.vx - 75, vy: o.vy - 40, r: o.r, rot: o.rot, vrot: -4, col: o.col[0], side: -1, life: 1.1 },
            { x: o.x + 6, y: o.y, vx: o.vx + 75, vy: o.vy - 40, r: o.r, rot: o.rot, vrot: 4, col: o.col[0], side: 1, life: 1.1 }
          );
        }
      }
    };

    const coords = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return {
        px: ((e.clientX - r.left) * W) / (r.width || W),
        py: ((e.clientY - r.top) * H) / (r.height || H)
      };
    };

    const onPointerDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (paused) return;
      slicing = true;
      strokeHits = 0;
      const { px, py } = coords(e);
      trail = [{ x: px, y: py, life: 0.22 }];
      sliceAt(px, py);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (ended || paused) return;
      if (!slicing && e.pointerType === 'touch') return;
      // On desktop mouse hover OR touch drag, allow fluid katana slicing!
      const { px, py } = coords(e);
      sliceAt(px, py);
    };

    const onPointerUp = () => { slicing = false; strokeHits = 0; };

    const onKey = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (e.key === 'p' || e.key === 'P') paused = !paused;
      if (ended && (e.key === ' ' || e.key === 'Enter')) reset();
    };

    window.addEventListener('keydown', onKey);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);

    reset();

    const loop = rafLoop((dt) => {
      if (!paused && !ended) {
        elapsed += dt;
        frenzyT = Math.max(0, frenzyT - dt);
        if (strokeTimer > 0) { strokeTimer -= dt; if (strokeTimer <= 0) strokeHits = 0; }
        spawnCd -= dt;
        if (spawnCd <= 0) {
          launchWave();
          spawnCd = frenzyT > 0 ? 0.34 : Math.max(0.68, 1.45 - elapsed * 0.012);
        }

        for (const o of orbs) {
          o.vy += 520 * dt;
          o.x += o.vx * dt;
          o.y += o.vy * dt;
          o.rot += o.vrot * dt;
          if (!o.sliced && o.vy > 0 && o.y > H + 34) {
            o.sliced = true;
            if (o.kind !== 'bomb') {
              lives--;
              floats.push({ x: Math.max(50, Math.min(W - 50, o.x)), y: H - 30, txt: 'MISSED!', col: '#f43f5e', life: 0.8 });
              audio.beep(150, 0.12, 'sawtooth', 0.045, 95);
              if (lives <= 0) {
                ended = true;
                audio.chord([240, 180, 120], 0.26, 'sawtooth', 0.05);
                hooks.onEnd(score);
              }
            }
          }
        }
        orbs = orbs.filter((o) => !o.sliced && o.y <= H + 50);

        for (const h of halves) {
          h.vy += 560 * dt;
          h.x += h.vx * dt;
          h.y += h.vy * dt;
          h.rot += h.vrot * dt;
          h.life -= dt;
        }
        halves = halves.filter((h) => h.life > 0 && h.y < H + 60);

        for (const t of trail) t.life -= dt;
        trail = trail.filter((t) => t.life > 0);

        for (const fl of floats) { fl.y -= 38 * dt; fl.life -= dt; }
        floats = floats.filter((fl) => fl.life > 0);
        P.update(dt);
      }

      // Render Cyber Dojo Background
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, frenzyT > 0 ? '#240b36' : '#07091b');
      bg.addColorStop(1, frenzyT > 0 ? '#11052c' : '#130d2e');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      drawStars(ctx, stars, elapsed, 0.55);

      // HUD
      plainText(ctx, `SCORE ${score}`, 24, 28, 19, '#f8fafc', 'left', 800);
      plainText(ctx, `BEST ${best}`, W / 2, 28, 14, '#fde047', 'center', 700);
      if (frenzyT > 0) glowText(ctx, `HYPER FRENZY ${frenzyT.toFixed(1)}s`, W / 2, 54, 16, '#fde047', 14);
      plainText(ctx, '♥ '.repeat(Math.max(0, lives)).trim() || '0', W - 24, 28, 19, '#f43f5e', 'right', 800);

      // Sliced Halves
      for (const h of halves) {
        ctx.save();
        ctx.translate(h.x, h.y);
        ctx.rotate(h.rot);
        ctx.globalAlpha = Math.min(1, h.life);
        ctx.fillStyle = h.col;
        ctx.beginPath();
        ctx.arc(0, 0, h.r, h.side === -1 ? Math.PI / 2 : -Math.PI / 2, h.side === -1 ? (Math.PI * 3) / 2 : Math.PI / 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Whole Orbs & Bombs
      for (const o of orbs) {
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.rotate(o.rot);
        if (o.kind === 'bomb') {
          ctx.shadowColor = '#f43f5e';
          ctx.shadowBlur = 16;
          ctx.fillStyle = '#1e1b4b';
          ctx.beginPath(); ctx.arc(0, 0, o.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 3; ctx.stroke();
          plainText(ctx, '✕', 0, 1, 18, '#f43f5e', 'center', 900);
        } else {
          const g = ctx.createRadialGradient(-6, -6, 3, 0, 0, o.r);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.35, o.col[0]);
          g.addColorStop(1, o.col[1]);
          ctx.shadowColor = o.col[0];
          ctx.shadowBlur = o.kind === 'gold' ? 22 : 14;
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(0, 0, o.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }

      // Glowing Katana Blade Trail
      if (trail.length >= 2) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1], b = trail[i];
          const w = Math.max(1.5, (b.life / 0.22) * 9);
          ctx.strokeStyle = '#38bdf8';
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 14;
          ctx.lineWidth = w;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.shadowBlur = 0;
          ctx.lineWidth = w * 0.4;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
        ctx.restore();
      }

      P.draw(ctx);
      for (const fl of floats) glowText(ctx, fl.txt, fl.x, fl.y, 16, fl.col, 12);
      plainText(ctx, CREDIT, W - 14, H - 10, 10, 'rgba(148,163,184,0.55)', 'right', 500);

      if (paused || ended) {
        overlayPanel(ctx, W / 2 - 190, H / 2 - 76, 380, 152);
        glowText(ctx, ended ? 'BLADE SHATTERED' : 'PAUSED', W / 2, H / 2 - 22, 27, ended ? '#f43f5e' : '#38bdf8');
        plainText(ctx, ended ? `Score: ${score} · Best: ${best}` : 'Press P or Pause to resume', W / 2, H / 2 + 12, 15, '#fde047');
        if (ended) plainText(ctx, 'Tap / Click / Space to slice again', W / 2, H / 2 + 42, 13, '#cbd5e1');
      }
    });

    return {
      restart: reset,
      stop() {
        loop.stop();
        window.removeEventListener('keydown', onKey);
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
      },
      pause() { paused = !paused; }
    };
  }
};

export default engine;
