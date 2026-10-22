import { setupCanvas, W, H, rafLoop, type EngineModule, type EngineHandle } from '../engine-types';
import { audio, bestScore, glowText, plainText, Particles, seeded, starField, drawStars, overlayPanel, CREDIT, rr } from '../fx';

/* Orbit Catch — original arcade defender by GameVerse Studio (Ahmed Becetti).
   Your pod auto-orbits a space station; steer with ←/→ (or hold the on-screen
   buttons), tap/Space to reverse. Catch falling stars (+10) and rare gold stars
   (+25), never touch mines, and never let anything reach the core. Speed and
   spawn rate ramp with score; sector banner every 150 points. 3 shields. */

const R = 150;             // orbit radius
const CORE = 26;           // core kill radius
type Item = { a: number; r: number; v: number; kind: 'star' | 'gold' | 'mine'; spin: number };

const engine: EngineModule = {
  start(canvas, hooks): EngineHandle {
    const ctx = setupCanvas(canvas);
    const stars = starField(42, 110, W, H);
    const rnd = seeded(9001);
    const ringDots = Array.from({ length: 40 }, (_, i) => ({ a: (i / 40) * Math.PI * 2, tw: rnd() }));
    const P = new Particles();

    let mode: 'title' | 'run' | 'dead' = 'title';
    let paused = false;
    let score = 0, lives = 3, time = 0, spawnT = 1.2, bannerT = 0, banner = '', flash = 0, shake = 0;
    let ang = -Math.PI / 2, dir = 1, holdL = false, holdR = false, dash = 0;
    let items: Item[] = [];
    let trail: { x: number; y: number; a: number }[] = [];
    const best = bestScore.get('orbit-catch');

    const omega = () => 1.15 + Math.min(1.1, score / 900);
    const podPos = () => ({ x: W / 2 + Math.cos(ang) * R, y: H / 2 + Math.sin(ang) * R });

    const reset = () => {
      score = 0; lives = 3; time = 0; spawnT = 1.0; items = []; trail = [];
      ang = -Math.PI / 2; dir = 1; dash = 0; bannerT = 0; flash = 0; shake = 0;
      hooks.onScore(0);
    };
    const startRun = () => { audio.unlock(); reset(); mode = 'run'; };
    const endRun = () => {
      mode = 'dead';
      bestScore.submit('orbit-catch', score);
      hooks.onEnd(score);
      audio.chord([392, 311, 233], 0.22, 'sawtooth', 0.03);
    };
    const hurt = (x: number, y: number) => {
      lives--; flash = 0.5; shake = 10;
      P.burst(x, y, 26, ['#f87171', '#fbbf24', '#f472b6'], 240, 60, 3.4);
      audio.beep(160, 0.2, 'sawtooth', 0.05, 60);
      if (lives <= 0) endRun();
    };

    const spawn = () => {
      const roll = Math.random();
      const kind: Item['kind'] = roll < 0.66 ? 'star' : roll < 0.8 ? 'gold' : 'mine';
      items.push({ a: Math.random() * Math.PI * 2, r: 560, v: 62 + Math.min(88, score / 6) + Math.random() * 34, kind, spin: Math.random() * 6 });
    };

    const update = (dt: number) => {
      time += dt;
      if (bannerT > 0) bannerT -= dt;
      if (flash > 0) flash -= dt;
      if (shake > 0) shake = Math.max(0, shake - dt * 34);
      dash = Math.max(0, dash - dt * 3);
      const d = holdL ? -1 : holdR ? 1 : dir;
      ang += d * (omega() + dash) * dt;
      const p = podPos();
      trail.unshift({ x: p.x, y: p.y, a: ang });
      if (trail.length > 14) trail.pop();

      spawnT -= dt;
      if (spawnT <= 0) { spawn(); spawnT = Math.max(0.34, 1.15 - score / 1400); }

      const kept: Item[] = [];
      for (const it of items) {
        it.r -= it.v * dt; it.spin += dt * 3;
        const ix = W / 2 + Math.cos(it.a) * it.r, iy = H / 2 + Math.sin(it.a) * it.r;
        let da = Math.abs(((it.a - ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (it.r < R + 16 && it.r > R - 16 && da < 0.17) {
          if (it.kind === 'mine') { hurt(ix, iy); continue; }
          const gain = it.kind === 'gold' ? 25 : 10;
          score += gain; hooks.onScore(score);
          P.burst(ix, iy, it.kind === 'gold' ? 24 : 14, it.kind === 'gold' ? ['#fde047', '#facc15', '#fff7c9'] : ['#67e8f9', '#22d3ee', '#a5f3fc'], 190, 40, 2.6);
          audio.beep(it.kind === 'gold' ? 880 : 660, 0.07, 'triangle', 0.045, it.kind === 'gold' ? 1320 : 880);
          const sector = Math.floor(score / 150) + 1;
          if (bannerT <= 0 && score % 150 < gain) { banner = `SECTOR ${sector}`; bannerT = 1.6; audio.chord([523, 659, 784], 0.16, 'triangle', 0.03); }
          continue;
        }
        if (it.r <= CORE) { hurt(ix, iy); continue; }
        kept.push(it);
      }
      items = kept;
      P.update(dt);
    };

    const drawStar = (x: number, y: number, s: number, color: string, spin: number) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(spin);
      ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 14;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rr2 = i % 2 === 0 ? s : s * 0.45;
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2);
      }
      ctx.closePath(); ctx.fill(); ctx.restore();
    };
    const drawMine = (x: number, y: number, s: number, spin: number) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(spin);
      ctx.fillStyle = '#1f2937'; ctx.strokeStyle = '#f87171'; ctx.lineWidth = 2;
      ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(0, 0, s * 0.62, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * s * 0.6, Math.sin(a) * s * 0.6); ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s); ctx.stroke();
      }
      ctx.restore();
    };

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#050312'); g.addColorStop(0.6, '#0b1030'); g.addColorStop(1, '#04020c');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.save();
      if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      drawStars(ctx, stars, time);

      // orbit ring
      ctx.strokeStyle = 'rgba(34,211,238,.28)'; ctx.lineWidth = 2; ctx.setLineDash([6, 10]);
      ctx.beginPath(); ctx.arc(W / 2, H / 2, R, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      for (const d of ringDots) {
        ctx.fillStyle = `rgba(167,139,250,${0.25 + 0.35 * Math.abs(Math.sin(time * 2 + d.tw * 6))})`;
        ctx.beginPath(); ctx.arc(W / 2 + Math.cos(d.a) * R, H / 2 + Math.sin(d.a) * R, 1.6, 0, Math.PI * 2); ctx.fill();
      }

      // core station
      const pulse = 1 + Math.sin(time * 3) * 0.06;
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(time * 0.4);
      ctx.fillStyle = '#0ea5e9'; ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 26;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ctx.lineTo(Math.cos(a) * CORE * pulse, Math.sin(a) * CORE * pulse); }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e0f2fe'; ctx.shadowBlur = 0; ctx.beginPath(); ctx.arc(0, 0, 8 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // pod trail + pod
      trail.forEach((t, i) => {
        ctx.fillStyle = `rgba(34,211,238,${0.28 * (1 - i / trail.length)})`;
        ctx.beginPath(); ctx.arc(t.x, t.y, 9 - i * 0.5, 0, Math.PI * 2); ctx.fill();
      });
      const p = podPos();
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang + Math.PI / 2);
      ctx.fillStyle = '#22d3ee'; ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 18;
      rr(ctx, -11, -8, 22, 16, 7); ctx.fill();
      ctx.fillStyle = '#0b1220'; ctx.shadowBlur = 0; rr(ctx, -6, -4, 12, 8, 4); ctx.fill();
      ctx.restore();

      for (const it of items) {
        const ix = W / 2 + Math.cos(it.a) * it.r, iy = H / 2 + Math.sin(it.a) * it.r;
        if (it.kind === 'mine') drawMine(ix, iy, 13, it.spin);
        else drawStar(ix, iy, it.kind === 'gold' ? 13 : 10, it.kind === 'gold' ? '#fde047' : '#67e8f9', it.spin);
      }
      P.draw(ctx);
      ctx.restore();

      if (flash > 0) { ctx.fillStyle = `rgba(239,68,68,${flash * 0.4})`; ctx.fillRect(0, 0, W, H); }

      // HUD
      glowText(ctx, String(score), W - 24, 34, 26, '#22d3ee', 16, 'right');
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < lives ? '#4ade80' : 'rgba(148,163,184,.25)';
        ctx.beginPath(); ctx.arc(24 + i * 22, 26, 7, 0, Math.PI * 2); ctx.fill();
      }
      if (bannerT > 0) glowText(ctx, banner, W / 2, H / 2 - 70, 30, '#e879f9', 22);

      if (mode === 'title' || mode === 'dead') {
        overlayPanel(ctx, W / 2 - 210, H / 2 - 108, 420, 216);
        glowText(ctx, 'ORBIT CATCH', W / 2, H / 2 - 62, 34, '#22d3ee', 24);
        plainText(ctx, mode === 'dead' ? `Run over — score ${score}` : 'Defend the station', W / 2, H / 2 - 26, 16, '#e2e8f0');
        plainText(ctx, 'Steer ←/→ or hold buttons · tap/Space reverses', W / 2, H / 2 + 2, 13, '#94a3b8');
        plainText(ctx, 'Catch stars +10 · gold +25 · avoid mines & core hits', W / 2, H / 2 + 24, 13, '#94a3b8');
        plainText(ctx, `Best ${Math.max(best, score)}`, W / 2, H / 2 + 52, 14, '#fde047');
        plainText(ctx, mode === 'dead' ? 'Press any key to fly again' : 'Press any key or tap to start', W / 2, H / 2 + 80, 13, '#67e8f9');
        plainText(ctx, CREDIT, W / 2, H - 12, 10, 'rgba(148,163,184,.7)');
      }
    };

    const loop = rafLoop((dt) => { if (!paused && mode === 'run') update(dt); draw(); });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (mode !== 'run') { startRun(); return; }
      if (e.key === 'ArrowLeft') holdL = true;
      else if (e.key === 'ArrowRight') holdR = true;
      else if (e.key === ' ') { dir *= -1; dash = 1.6; audio.beep(420, 0.05, 'square', 0.03); }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') holdL = false;
      if (e.key === 'ArrowRight') holdR = false;
    };
    const onPointer = () => { if (mode !== 'run') startRun(); else { dir *= -1; dash = 1.6; audio.beep(420, 0.05, 'square', 0.03); } };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointer);

    return {
      restart() { audio.unlock(); reset(); mode = 'run'; },
      stop() { loop.stop(); window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); canvas.removeEventListener('pointerdown', onPointer); },
      pause() { paused = !paused; },
      input(action, down) {
        if (mode !== 'run' && down) { startRun(); return; }
        if (action === 'left') holdL = down;
        else if (action === 'right') holdR = down;
        else if (action === 'jump' && down) { dir *= -1; dash = 1.6; }
      }
    };
  }
};
export default engine;
