import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Orb Weaver — original GameVerse Studio web-connecting puzzle.
   Connect all orbs into one closed network without crossing your own lines.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Orb = { x: number; y: number; deg: number; links: number[] };
type Edge = [number, number];

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let orbs: Orb[] = [];
    let edges: Edge[] = [];
    let selected = -1;
    let score = 0, best = bestScore.get('orb-weaver');
    let level = 1, moves = 0, maxMoves = 40;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, celebrateT = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const build = (lv: number) => {
      const n = Math.min(10, 5 + lv);
      orbs = [];
      const cx = W / 2, cy = H / 2 + 10;
      const radius = Math.min(W, H) * 0.32;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        orbs.push({
          x: cx + Math.cos(a) * radius,
          y: cy + Math.sin(a) * radius,
          deg: 0,
          links: []
        });
      }
      // required degree pattern: alternate 2 and 3 so a connected solution exists
      for (let i = 0; i < n; i++) {
        orbs[i].deg = i % 3 === 0 ? 3 : 2;
      }
      // ensure sum of degrees even
      const sum = orbs.reduce((s, o) => s + o.deg, 0);
      if (sum % 2 === 1) {
        const o = orbs.find((x) => x.deg === 2);
        if (o) o.deg = 3;
        else if (orbs[0]) orbs[0].deg = 2;
      }
      edges = [];
      moves = 0;
      maxMoves = 30 + n * 4;
      selected = -1;
      celebrateT = 0;
    };

    const reset = () => {
      level = 1; score = 0;
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0;
      particles = []; floats = [];
      build(1);
      hooks.onScore(0);
    };

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 55 + (i % 4) * 35;
        particles.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (particles.length > 150) particles.splice(0, particles.length - 150);
    };

    const hasEdge = (a: number, b: number): boolean =>
      edges.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

    const segsCross = (a: number, b: number, c: number, d: number): boolean => {
      if (a === c || a === d || b === c || b === d) return false;
      const o = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => {
        const v = (qy - py) * (qx - px) - (ry - py) * (rx - px);
        return v > 0 ? 1 : v < 0 ? -1 : 0;
      };
      const p1 = orbs[a], p2 = orbs[b], p3 = orbs[c], p4 = orbs[d];
      const o1 = o(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
      const o2 = o(p1.x, p1.y, p2.x, p2.y, p4.x, p4.y);
      const o3 = o(p3.x, p3.y, p4.x, p4.y, p1.x, p1.y);
      const o4 = o(p3.x, p3.y, p4.x, p4.y, p2.x, p2.y);
      return o1 !== o2 && o3 !== o4;
    };

    const wouldCross = (a: number, b: number): boolean => {
      for (const [x, y] of edges) {
        if (segsCross(a, b, x, y)) return true;
      }
      return false;
    };

    const allComplete = (): boolean => orbs.every((o) => o.links.length >= o.deg);

    const connected = (): boolean => {
      if (orbs.length === 0) return false;
      const seen = new Set<number>([0]);
      const stack = [0];
      while (stack.length) {
        const i = stack.pop()!;
        for (const j of orbs[i].links) {
          if (!seen.has(j)) {
            seen.add(j);
            stack.push(j);
          }
        }
      }
      return seen.size === orbs.length;
    };

    const clickOrb = (i: number) => {
      if (!started || paused || ended || celebrateT > 0) return;
      audio.unlock();
      if (selected === -1) {
        if (orbs[i].links.length >= orbs[i].deg) return;
        selected = i;
        audio.beep(520, 0.05, 'triangle', 0.035);
        return;
      }
      if (selected === i) {
        selected = -1;
        return;
      }
      if (orbs[selected].links.length >= orbs[selected].deg) {
        selected = i;
        return;
      }
      if (hasEdge(selected, i)) {
        // remove edge
        edges = edges.filter(([x, y]) => !((x === selected && y === i) || (x === i && y === selected)));
        orbs[selected].links = orbs[selected].links.filter((j) => j !== i);
        orbs[i].links = orbs[i].links.filter((j) => j !== selected);
        moves++;
        audio.beep(300, 0.05, 'sine', 0.03);
        selected = -1;
        hooks.onScore(score);
        return;
      }
      if (orbs[i].links.length >= orbs[i].deg) {
        audio.beep(200, 0.06, 'square', 0.03);
        return;
      }
      if (wouldCross(selected, i)) {
        shake = 6;
        audio.beep(160, 0.08, 'sawtooth', 0.04);
        floats.push({ x: (orbs[selected].x + orbs[i].x) / 2, y: (orbs[selected].y + orbs[i].y) / 2, text: '✕', life: 0.5, col: '#f43f5e' });
        selected = -1;
        return;
      }
      // add edge
      edges.push([selected, i]);
      orbs[selected].links.push(i);
      orbs[i].links.push(selected);
      moves++;
      audio.beep(600 + moves * 8, 0.06, 'triangle', 0.04);
      selected = -1;
      hooks.onScore(score);

      if (allComplete() && connected()) {
        const pts = 100 * level + Math.max(0, maxMoves - moves) * 10;
        score += pts;
        celebrateT = 1;
        shake = 8;
        audio.chord([523, 659, 784, 1047], 0.14, 'triangle', 0.05);
        for (const o of orbs) burst(o.x, o.y, '#a855f7', 6);
        floats.push({ x: W / 2, y: H / 2, text: `+${pts}`, life: 1, col: '#fde047' });
        hooks.onScore(score);
        if (score > best) { best = score; bestScore.submit('orb-weaver', score); }
        if (level >= 6) {
          ended = true;
          hooks.onEnd(score);
        } else {
          setTimeout(() => {
            if (!ended && !paused) {
              level++;
              build(level);
              hooks.onScore(score);
            }
          }, 700);
        }
        return;
      }

      if (moves >= maxMoves) {
        ended = true;
        audio.chord([330, 262, 196], 0.18, 'sawtooth', 0.05);
        if (score > best) { best = score; bestScore.submit('orb-weaver', score); }
        hooks.onScore(score);
        hooks.onEnd(score);
      }
    };

    const onPointer = (e: PointerEvent) => {
      if (e.type !== 'pointerdown') return;
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused || celebrateT > 0) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const py = ((e.clientY - rect.top) * H) / (rect.height || rect.height);
      let bestI = -1, bestD = 40;
      orbs.forEach((o, i) => {
        const d = Math.hypot(o.x - px, o.y - py);
        if (d < bestD) { bestD = d; bestI = i; }
      });
      if (bestI >= 0) clickOrb(bestI);
    };
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === 'Backspace' && edges.length) {
        const [a, b] = edges[edges.length - 1];
        edges.pop();
        orbs[a].links = orbs[a].links.filter((j) => j !== b);
        orbs[b].links = orbs[b].links.filter((j) => j !== a);
        audio.beep(300, 0.05, 'sine', 0.03);
      }
      // number keys 1-9 select orbs
      const n = Number(e.key);
      if (n >= 1 && n <= orbs.length) clickOrb(n - 1);
    };
    canvas.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (celebrateT > 0) celebrateT -= dt;
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 140 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 36 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 50) * shake * 0.5);
        const bg = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.7);
        bg.addColorStop(0, '#12081f');
        bg.addColorStop(1, '#05030f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // edges
        for (const [a, b] of edges) {
          const p1 = orbs[a], p2 = orbs[b];
          ctx.strokeStyle = '#a855f7';
          ctx.lineWidth = 5;
          ctx.shadowColor = '#a855f7';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
          ctx.shadowBlur = 0;
        }

        // preview line
        if (selected >= 0) {
          ctx.strokeStyle = 'rgba(168,85,247,.45)';
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 8]);
          for (let i = 0; i < orbs.length; i++) {
            if (i === selected) continue;
            if (orbs[i].links.length >= orbs[i].deg) continue;
            if (wouldCross(selected, i)) continue;
            ctx.beginPath();
            ctx.moveTo(orbs[selected].x, orbs[selected].y);
            ctx.lineTo(orbs[i].x, orbs[i].y);
            ctx.stroke();
          }
          ctx.setLineDash([]);
        }

        // orbs
        orbs.forEach((o, i) => {
          const done = o.links.length >= o.deg;
          const col = done ? '#34d399' : selected === i ? '#fde047' : '#22d3ee';
          const g = ctx.createRadialGradient(o.x - 8, o.y - 8, 4, o.x, o.y, 26);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.3, col);
          g.addColorStop(1, 'rgba(15,23,42,.95)');
          ctx.fillStyle = g;
          ctx.shadowColor = col;
          ctx.shadowBlur = selected === i || done ? 20 : 10;
          ctx.beginPath(); ctx.arc(o.x, o.y, 24, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = 'rgba(255,255,255,.4)';
          ctx.lineWidth = 2;
          ctx.stroke();
          // degree pips
          for (let d = 0; d < o.deg; d++) {
            const a = -Math.PI / 2 + (d / o.deg) * Math.PI * 2;
            const px = o.x + Math.cos(a) * 34;
            const py = o.y + Math.sin(a) * 34;
            ctx.fillStyle = d < o.links.length ? '#fde047' : 'rgba(148,163,184,.5)';
            ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill();
          }
          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 14px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(i + 1), o.x, o.y + 1);
        });

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
          ctx.fillStyle = f.col;
          ctx.font = 'bold 22px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';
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
        ctx.fillText(`LEVEL ${level}/6 · ${edges.length}/${orbs.reduce((s, o) => s + o.deg, 0) / 2} LINKS`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = moves >= maxMoves - 5 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`MOVES ${moves}/${maxMoves}`, W - 18, 32);
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#05030f';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Level: ${level} Moves: ${moves}`, 20, 30);
        ctx.fillStyle = '#a855f7';
        for (const o of orbs) { ctx.beginPath(); ctx.arc(o.x, o.y, 20, 0, Math.PI * 2); ctx.fill(); }
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('ORB WEAVER', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Tap two orbs to link · fill every degree · never cross lines', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Web Failed — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? 'Space / Restart to reweave' : 'Press P or Pause to resume', W / 2, H / 2 + 26);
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
        if (down && action === 'jump') { if (!started) started = true; else if (ended) reset(); }
      }
    };
  }
};
export default engine;
