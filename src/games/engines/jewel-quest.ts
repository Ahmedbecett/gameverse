import { setupCanvas, W, H, rafLoop, type EngineModule, type EngineHandle } from '../engine-types';
import { audio, bestScore, rr, glowText, plainText, Particles, overlayPanel, CREDIT } from '../fx';

/* Jewel Quest v2 — original match-3 by GameVerse Studio (Ahmed Becetti).
   12 themed levels (Amethyst Night → Dragon's Hoard, unique palette per level),
   special gems: match 4 forges a LINE BLASTER (clears its row/column),
   match 5 or an L/T cross forges a COLOR BOMB (swap it to purge a colour),
   landing squash bounce, idle move hints, auto-shuffle on deadlock, combo
   callouts with screen flash, victory fireworks, cascades with multipliers. */

const COLS = 8, ROWS = 8, CELL = 46;
const BX = (W - COLS * CELL) / 2, BY = 62;
const TYPES = 6;

const LEVELS = [
  { target: 1200, moves: 20 }, { target: 1800, moves: 20 }, { target: 2400, moves: 19 },
  { target: 3000, moves: 18 }, { target: 3600, moves: 17 }, { target: 4200, moves: 16 },
  { target: 4800, moves: 16 }, { target: 5400, moves: 15 }, { target: 6000, moves: 14 },
  { target: 6800, moves: 14 }, { target: 7600, moves: 13 }, { target: 8600, moves: 12 }
];

const THEMES: { name: string; bg: [string, string]; neon: string }[] = [
  { name: 'AMETHYST NIGHT', bg: ['#150a33', '#070512'], neon: '#a855f7' },
  { name: 'EMERALD VAULT', bg: ['#04150e', '#030a07'], neon: '#10b981' },
  { name: 'RUBY FORGE', bg: ['#1c0509', '#0d0205'], neon: '#e11d48' },
  { name: 'SAPPHIRE DEEP', bg: ['#050f22', '#02060f'], neon: '#3b82f6' },
  { name: 'TOPAZ DAWN', bg: ['#1a1204', '#0b0802'], neon: '#f59e0b' },
  { name: 'ROSE QUARTZ', bg: ['#1d0a17', '#0d040b'], neon: '#f472b6' },
  { name: 'ICE PALACE', bg: ['#0a1620', '#040a10'], neon: '#22d3ee' },
  { name: 'JUNGLE TEMPLE', bg: ['#0c1706', '#050a02'], neon: '#84cc16' },
  { name: 'OBSIDIAN MINE', bg: ['#101014', '#050507'], neon: '#94a3b8' },
  { name: 'CORAL REEF', bg: ['#06171a', '#020c0e'], neon: '#06b6d4' },
  { name: 'GOLDEN CITADEL', bg: ['#191203', '#0a0701'], neon: '#eab308' },
  { name: "DRAGON'S HOARD", bg: ['#180505', '#0c0202'], neon: '#ef4444' }
];

type Sp = 0 | 1 | 2 | 3; // 0 none · 1 line-h · 2 line-v · 3 color bomb
type Cell = { t: number; y: number; vy: number; pop: number; sp: Sp };
type Gem = Cell | null;

const GEM_COLORS: [string, string, string][] = [
  ['#fecdd3', '#e11d48', '#881337'], // ruby
  ['#bbf7d0', '#10b981', '#065f46'], // emerald
  ['#bfdbfe', '#3b82f6', '#1e3a8a'], // sapphire
  ['#fde68a', '#f59e0b', '#92400e'], // topaz
  ['#e9d5ff', '#a855f7', '#6b21a8'], // amethyst
  ['#a5f3fc', '#06b6d4', '#155e75']  // aqua
];

const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

const engine: EngineModule = {
  start(canvas, hooks): EngineHandle {
    const ctx = setupCanvas(canvas);
    const P = new Particles();
    let grid: Gem[][] = [];
    let level = 0, score = 0, moves = 0, combo = 0;
    let mode: 'title' | 'play' | 'won' | 'lost' | 'alldone' = 'title';
    let sel: { r: number; c: number } | null = null;
    let swapAnim: { a: { r: number; c: number }; b: { r: number; c: number }; t: number; back?: boolean } | null = null;
    let busy = false, time = 0, paused = false;
    let floats: { x: number; y: number; text: string; life: number; color: string }[] = [];
    let flashT = 0, idleT = 0, hintT = 0, winFx = 0, fnext = 0;
    let hintCells: number[] | null = null;
    const best = bestScore.get('jewel-quest');

    const rndType = () => (Math.random() * TYPES) | 0;
    function makeBoard() {
      grid = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => ({ t: rndType(), y: 0, vy: 0, pop: 0, sp: 0 as Sp })));
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        while (
          (c >= 2 && grid[r][c - 1]!.t === grid[r][c]!.t && grid[r][c - 2]!.t === grid[r][c]!.t) ||
          (r >= 2 && grid[r - 1][c]!.t === grid[r][c]!.t && grid[r - 2][c]!.t === grid[r][c]!.t)
        ) grid[r][c]!.t = rndType();
      }
    }
    function startLevel(i: number) {
      level = i; makeBoard();
      score = 0; moves = LEVELS[i].moves; combo = 0; busy = false; sel = null;
      idleT = 0; hintCells = null; flashT = 0; winFx = 0;
      mode = 'play'; hooks.onScore(0);
    }

    /* runs of 3+; runs of 4+ forge a special at the swapped pivot (or centre);
       cells shared by a horizontal AND vertical run forge a COLOR BOMB */
    type Runs = { set: Set<number>; make: { idx: number; sp: Sp; t: number }[] };
    function findRuns(swapA?: number, swapB?: number): Runs {
      const runs: number[][] = [];
      for (let r = 0; r < ROWS; r++) {
        let run = [r * COLS];
        for (let c = 1; c <= COLS; c++) {
          const same = c < COLS && grid[r][c] && grid[r][c - 1] && grid[r][c]!.t === grid[r][c - 1]!.t;
          if (same) run.push(r * COLS + c);
          else { if (run.length >= 3) runs.push(run); run = [r * COLS + c]; }
        }
      }
      for (let c = 0; c < COLS; c++) {
        let run = [c];
        for (let r = 1; r <= ROWS; r++) {
          const same = r < ROWS && grid[r][c] && grid[r - 1][c] && grid[r][c]!.t === grid[r - 1][c]!.t;
          if (same) run.push(r * COLS + c);
          else { if (run.length >= 3) runs.push(run); run = [r * COLS + c]; }
        }
      }
      const set = new Set<number>();
      const cnt = new Map<number, number>();
      for (const run of runs) for (const idx of run) { set.add(idx); cnt.set(idx, (cnt.get(idx) ?? 0) + 1); }
      const make: Runs['make'] = [];
      const used = new Set<number>();
      const tOf = (idx: number) => grid[(idx / COLS) | 0][idx % COLS]!.t;
      cnt.forEach((n, idx) => {
        if (n >= 2 && !used.has(idx)) { used.add(idx); make.push({ idx, sp: 3, t: tOf(idx) }); }
      });
      for (const run of runs) {
        if (run.length < 4) continue;
        const horiz = ((run[0] / COLS) | 0) === ((run[run.length - 1] / COLS) | 0);
        let pivot = run[(run.length / 2) | 0];
        if (swapA !== undefined && run.includes(swapA)) pivot = swapA;
        else if (swapB !== undefined && run.includes(swapB)) pivot = swapB;
        if (used.has(pivot)) {
          const alt = run.find((i) => !used.has(i));
          if (alt === undefined) continue;
          pivot = alt;
        }
        used.add(pivot);
        make.push({ idx: pivot, sp: run.length >= 5 ? 3 : horiz ? 1 : 2, t: tOf(pivot) });
      }
      for (const m of make) set.delete(m.idx);
      return { set, make };
    }

    /* clears cells, detonating specials in a chain (line → row/col, bomb → colour) */
    function clearCells(idxList: Iterable<number>, mult: number): number {
      const q = [...idxList];
      const done = new Set<number>();
      let gained = 0;
      while (q.length) {
        const idx = q.pop()!;
        if (done.has(idx)) continue;
        done.add(idx);
        const r = (idx / COLS) | 0, c = idx % COLS;
        const g = grid[r][c];
        if (!g) continue;
        gained += 60 * mult;
        const [hi, mid] = GEM_COLORS[g.t];
        P.burst(BX + c * CELL + CELL / 2, BY + r * CELL + CELL / 2, g.sp === 3 ? 22 : 12, [hi, mid, '#ffffff'], g.sp ? 220 : 170, 260, g.sp === 3 ? 4 : 3);
        if (g.sp === 1) { for (let cc = 0; cc < COLS; cc++) q.push(r * COLS + cc); audio.beep(340, 0.16, 'sawtooth', 0.05, 560); }
        else if (g.sp === 2) { for (let r2 = 0; r2 < ROWS; r2++) q.push(r2 * COLS + c); audio.beep(340, 0.16, 'sawtooth', 0.05, 560); }
        else if (g.sp === 3) {
          const t = g.t;
          for (let r2 = 0; r2 < ROWS; r2++) for (let c2 = 0; c2 < COLS; c2++) { const o = grid[r2][c2]; if (o && o.t === t) q.push(r2 * COLS + c2); }
          audio.beep(180, 0.24, 'sawtooth', 0.06, 60);
          flashT = Math.max(flashT, 0.4);
        }
        grid[r][c] = null;
      }
      return gained;
    }

    function settle() {
      for (let c = 0; c < COLS; c++) {
        let write = ROWS - 1;
        for (let r = ROWS - 1; r >= 0; r--) {
          if (grid[r][c]) { const g = grid[r][c]!; grid[r][c] = null; grid[write][c] = g; write--; }
        }
        for (let r = write; r >= 0; r--) grid[r][c] = { t: rndType(), y: -(write - r + 1) * CELL - 20, vy: 0, pop: 0, sp: 0 };
      }
      window.setTimeout(() => { if (!paused) resolveMatches(); }, 260);
    }

    function resolveMatches(swapA?: number, swapB?: number) {
      const { set, make } = findRuns(swapA, swapB);
      if (set.size === 0 && make.length === 0) { combo = 0; busy = false; checkEnd(); return; }
      combo++;
      const gained = clearCells(set, combo);
      for (const m of make) {
        const r = (m.idx / COLS) | 0, c = m.idx % COLS;
        grid[r][c] = { t: m.t, y: -14, vy: 0, pop: 1, sp: m.sp };
        P.burst(BX + c * CELL + CELL / 2, BY + r * CELL + CELL / 2, 12, ['#ffffff', '#fbbf24', m.sp === 3 ? '#e879f9' : '#67e8f9'], 150, 200, 2.6);
        audio.beep(m.sp === 3 ? 880 : 720, 0.12, 'triangle', 0.045, m.sp === 3 ? 1320 : 980);
      }
      score += gained;
      hooks.onScore(score);
      const label = combo >= 5 ? 'GODLIKE!' : combo === 4 ? 'AMAZING!' : combo === 3 ? 'GREAT!' : combo === 2 ? 'SWEET!' : '';
      floats.push({ x: W / 2, y: BY + 30, text: label ? `+${gained} ${label} ×${combo}` : `+${gained}`, life: 0, color: combo > 1 ? '#f472b6' : '#fbbf24' });
      if (combo >= 3) flashT = Math.max(flashT, 0.3);
      audio.beep(520 + combo * 90, 0.12, 'triangle', 0.045, 760 + combo * 90);
      settle();
    }

    function checkEnd() {
      if (score >= LEVELS[level].target) {
        bestScore.submit('jewel-quest', score + level * 1000);
        hooks.onEnd(score);
        audio.chord([523, 659, 784, 1046]);
        winFx = 7; fnext = 0.1;
        mode = level === LEVELS.length - 1 ? 'alldone' : 'won';
      } else if (moves <= 0) {
        mode = 'lost';
        hooks.onEnd(score);
        audio.beep(196, 0.5, 'sawtooth', 0.05, 90);
      }
    }

    function trySwap(a: { r: number; c: number }, b: { r: number; c: number }) {
      if (busy || mode !== 'play') return;
      if (Math.abs(a.r - b.r) + Math.abs(a.c - b.c) !== 1) { sel = b; return; }
      const ga = grid[a.r][a.c], gb = grid[b.r][b.c];
      if (!ga || !gb) return;
      idleT = 0; hintCells = null;
      busy = true; sel = null;
      const ai = a.r * COLS + a.c, bi = b.r * COLS + b.c;

      /* color bomb swap: purges the partner colour (bomb+bomb clears the board) */
      if (ga.sp === 3 || gb.sp === 3) {
        moves--;
        swapAnim = { a, b, t: 0 };
        audio.beep(160, 0.3, 'sawtooth', 0.06, 50);
        window.setTimeout(() => {
          swapAnim = null;
          const list = new Set<number>();
          if (ga.sp === 3 && gb.sp === 3) {
            for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) list.add(r * COLS + c);
          } else {
            const bombIdx = ga.sp === 3 ? ai : bi, otherIdx = ga.sp === 3 ? bi : ai;
            const og = grid[(otherIdx / COLS) | 0][otherIdx % COLS]!;
            for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const g2 = grid[r][c]; if (g2 && g2.t === og.t) list.add(r * COLS + c); }
            list.add(bombIdx);
            if (og.sp === 1) for (let c = 0; c < COLS; c++) list.add(((otherIdx / COLS) | 0) * COLS + c);
            if (og.sp === 2) for (let r = 0; r < ROWS; r++) list.add(r * COLS + (otherIdx % COLS));
          }
          combo = 1;
          const gained = clearCells(list, 2);
          score += gained; hooks.onScore(score);
          floats.push({ x: W / 2, y: BY + 30, text: `+${gained} COLOR BOMB!`, life: 0, color: '#e879f9' });
          flashT = 0.5;
          settle();
        }, 140);
        return;
      }
      /* line blaster swap: detonates immediately, folding in any match it forms */
      if (ga.sp === 1 || ga.sp === 2 || gb.sp === 1 || gb.sp === 2) {
        const { set } = findRuns(ai, bi);
        moves--;
        swapAnim = { a, b, t: 0 };
        audio.beep(600, 0.1, 'square', 0.04, 900);
        const trigger = new Set<number>(set);
        if (ga.sp) trigger.add(ai);
        if (gb.sp) trigger.add(bi);
        window.setTimeout(() => {
          swapAnim = null;
          combo = 1;
          const gained = clearCells(trigger, 2);
          score += gained; hooks.onScore(score);
          floats.push({ x: W / 2, y: BY + 30, text: `+${gained} LINE BLAST!`, life: 0, color: '#67e8f9' });
          flashT = Math.max(flashT, 0.3);
          settle();
        }, 140);
        return;
      }
      /* classic swap */
      grid[a.r][a.c] = gb; grid[b.r][b.c] = ga;
      const { set, make } = findRuns(ai, bi);
      if (set.size > 0 || make.length > 0) {
        moves--;
        audio.beep(660, 0.07, 'square', 0.03, 880);
        swapAnim = { a, b, t: 0 };
        window.setTimeout(() => { swapAnim = null; resolveMatches(ai, bi); }, 140);
      } else {
        grid[a.r][a.c] = ga; grid[b.r][b.c] = gb;
        swapAnim = { a, b, t: 0, back: true };
        audio.beep(220, 0.09, 'sine', 0.03);
        window.setTimeout(() => { swapAnim = null; busy = false; }, 160);
      }
    }

    /* hint / deadlock detection: brute-force one swap lookahead */
    function findHint(): number[] | null {
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        for (const [dr, dc] of [[0, 1], [1, 0]] as const) {
          const r2 = r + dr, c2 = c + dc;
          if (r2 >= ROWS || c2 >= COLS) continue;
          const a = grid[r][c], b = grid[r2][c2];
          if (!a || !b || a.sp === 3 || b.sp === 3) { if (a?.sp === 3 || b?.sp === 3) return [r * COLS + c, r2 * COLS + c2]; continue; }
          grid[r][c] = b; grid[r2][c2] = a;
          const ok = findRuns().set.size > 0;
          grid[r][c] = a; grid[r2][c2] = b;
          if (ok) return [r * COLS + c, r2 * COLS + c2];
        }
      }
      return null;
    }
    function shuffle() {
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const g = grid[r][c];
        if (!g) continue;
        if (g.sp === 0) g.t = rndType();
        g.y = -20 - Math.random() * 60; g.pop = 0;
      }
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const g = grid[r][c];
        if (!g || g.sp !== 0) continue;
        let guard = 0;
        while (guard++ < 24 && (
          (c >= 2 && grid[r][c - 1]?.t === g.t && grid[r][c - 2]?.t === g.t) ||
          (r >= 2 && grid[r - 1][c]?.t === g.t && grid[r - 2][c]?.t === g.t)
        )) g.t = rndType();
      }
      floats.push({ x: W / 2, y: H / 2, text: 'NO MOVES — SHUFFLED!', life: 0, color: '#22d3ee' });
      audio.beep(300, 0.2, 'triangle', 0.04, 620);
    }

    /* ---------- gem drawing ---------- */
    function gem(x: number, y: number, t: number, scale = 1, alpha = 1, sp: Sp = 0, pop = 0) {
      const [hi, mid, dark] = GEM_COLORS[t];
      const s = CELL * 0.4 * scale;
      const sq = 0.14 * Math.sin(Math.min(1, Math.max(0, pop)) * Math.PI);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.scale(1 + sq, 1 - sq);
      if (sp === 3) {
        /* color bomb: rotating rainbow orb */
        const h = (time * 80) % 360;
        const bg2 = ctx.createRadialGradient(-s * 0.3, -s * 0.35, s * 0.1, 0, 0, s * 1.15);
        bg2.addColorStop(0, '#ffffff'); bg2.addColorStop(0.45, `hsl(${h} 90% 62%)`); bg2.addColorStop(1, `hsl(${(h + 70) % 360} 85% 30%)`);
        ctx.fillStyle = bg2;
        ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 14 * scale;
        ctx.beginPath(); ctx.arc(0, 0, s, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        for (let i = 0; i < 6; i++) {
          const a2 = time * 3 + (i * Math.PI) / 3;
          ctx.fillStyle = `hsl(${(h + i * 60) % 360} 95% 72%)`;
          ctx.beginPath(); ctx.arc(Math.cos(a2) * s * 0.55, Math.sin(a2) * s * 0.55, s * 0.16, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,255,255,.9)';
        ctx.beginPath(); ctx.ellipse(-s * 0.35, -s * 0.42, s * 0.2, s * 0.1, -0.6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        return;
      }
      const g = ctx.createRadialGradient(-s * 0.35, -s * 0.4, s * 0.15, 0, 0, s * 1.25);
      g.addColorStop(0, hi); g.addColorStop(0.5, mid); g.addColorStop(1, dark);
      ctx.fillStyle = g;
      ctx.shadowColor = mid; ctx.shadowBlur = 10 * scale;
      ctx.beginPath();
      if (t === 0) ctx.arc(0, 0, s, 0, Math.PI * 2);
      else if (t === 1) { for (let i = 0; i < 8; i++) { const a = (Math.PI / 4) * i + Math.PI / 8; const px = Math.cos(a) * s, py = Math.sin(a) * s; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); } ctx.closePath(); }
      else if (t === 2) { ctx.moveTo(0, -s); ctx.lineTo(s, 0); ctx.lineTo(0, s); ctx.lineTo(-s, 0); ctx.closePath(); }
      else if (t === 3) { ctx.moveTo(0, -s); ctx.lineTo(s * 0.95, s * 0.7); ctx.lineTo(-s * 0.95, s * 0.7); ctx.closePath(); }
      else if (t === 4) { for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i - Math.PI / 2; const px = Math.cos(a) * s, py = Math.sin(a) * s; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); } ctx.closePath(); }
      else { rr(ctx, -s * 0.85, -s * 0.85, s * 1.7, s * 1.7, s * 0.3); }
      ctx.fill();
      ctx.shadowBlur = 0;
      // facets
      ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1;
      ctx.beginPath();
      if (t === 2) { ctx.moveTo(-s * 0.5, 0); ctx.lineTo(0, -s * 0.4); ctx.lineTo(s * 0.5, 0); ctx.lineTo(0, s * 0.4); ctx.closePath(); }
      else { ctx.arc(0, 0, s * 0.55, 0, Math.PI * 2); }
      ctx.stroke();
      // sparkle
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath(); ctx.ellipse(-s * 0.35, -s * 0.4, s * 0.22, s * 0.12, -0.6, 0, Math.PI * 2); ctx.fill();
      if (sp === 1 || sp === 2) {
        /* line blaster: bright energy band + pulsing ring */
        ctx.save();
        ctx.globalAlpha = alpha * 0.92;
        ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 8;
        if (sp === 1) ctx.fillRect(-s * 1.12, -2.4, s * 2.24, 4.8);
        else ctx.fillRect(-2.4, -s * 1.12, 4.8, s * 2.24);
        ctx.restore();
        const pr = s + 3.5 + Math.sin(time * 6) * 1.6;
        ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(0, 0, pr, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }

    function board() {
      const th = THEMES[level];
      // themed felt background
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, th.bg[0]); bg.addColorStop(1, th.bg[1]);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      const vg = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 520);
      vg.addColorStop(0, rgba(th.neon, 0.14)); vg.addColorStop(1, 'rgba(0,0,0,.5)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
      // frame
      ctx.save();
      ctx.fillStyle = 'rgba(10,6,26,.85)';
      rr(ctx, BX - 10, BY - 10, COLS * CELL + 20, ROWS * CELL + 20, 16); ctx.fill();
      ctx.strokeStyle = rgba(th.neon, 0.6); ctx.lineWidth = 2;
      ctx.shadowColor = rgba(th.neon, 0.55); ctx.shadowBlur = 16;
      rr(ctx, BX - 10, BY - 10, COLS * CELL + 20, ROWS * CELL + 20, 16); ctx.stroke();
      ctx.restore();
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        ctx.fillStyle = (r + c) % 2 ? 'rgba(255,255,255,.03)' : 'rgba(255,255,255,.06)';
        ctx.fillRect(BX + c * CELL, BY + r * CELL, CELL, CELL);
      }
      if (sel) {
        ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 2.5;
        ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 12;
        rr(ctx, BX + sel.c * CELL + 2, BY + sel.r * CELL + 2, CELL - 4, CELL - 4, 8); ctx.stroke();
        ctx.shadowBlur = 0;
      }
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const g = grid[r][c];
        if (!g) continue;
        // fall easing + landing squash
        if (g.y < 0) { const prev = g.y; g.y += (0 - g.y) * 0.22 + 14; if (g.y > -1.5) { g.y = 0; if (prev < -8) g.pop = 1; } }
        let x = BX + c * CELL + CELL / 2, y = BY + r * CELL + CELL / 2 + g.y;
        if (swapAnim) {
          const { a, b, t } = swapAnim;
          const k = swapAnim.back ? 1 - t : t;
          if (a.r === r && a.c === c) { x += (b.c - a.c) * CELL * k; y += (b.r - a.r) * CELL * k; }
          if (b.r === r && b.c === c) { x += (a.c - b.c) * CELL * k; y += (a.r - b.r) * CELL * k; }
        }
        gem(x, y, g.t, 1, 1, g.sp, g.pop);
      }
      if (swapAnim) swapAnim.t = Math.min(1, swapAnim.t + 0.12);
      // idle hint pulse
      if (hintCells && mode === 'play' && !busy) {
        const a = 0.3 + 0.35 * Math.abs(Math.sin(hintT * 5));
        ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 3;
        for (const idx of hintCells) {
          const r = (idx / COLS) | 0, c = idx % COLS;
          rr(ctx, BX + c * CELL + 4, BY + r * CELL + 4, CELL - 8, CELL - 8, 8); ctx.stroke();
        }
      }
    }

    function hud() {
      const L = LEVELS[level];
      const th = THEMES[level];
      plainText(ctx, `LEVEL ${level + 1}/${LEVELS.length}`, 20, 22, 16, th.neon, 'left', 800);
      plainText(ctx, th.name, 20, 40, 11, rgba(th.neon, 0.75), 'left', 700);
      plainText(ctx, `MOVES ${moves}`, W - 20, 28, 16, moves <= 4 ? '#f87171' : '#e2e8f0', 'right', 800);
      // target bar
      const bw = 300, bx = W / 2 - bw / 2;
      ctx.fillStyle = 'rgba(148,163,184,.22)'; rr(ctx, bx, 18, bw, 14, 7); ctx.fill();
      const p = Math.min(1, score / L.target);
      const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      pg.addColorStop(0, '#22d3ee'); pg.addColorStop(1, th.neon);
      ctx.fillStyle = pg; rr(ctx, bx, 18, bw * p, 14, 7); ctx.fill();
      plainText(ctx, `${score} / ${L.target}`, W / 2, 44, 12, 'rgba(226,232,240,.8)');
      plainText(ctx, `BEST ${Math.max(best, score)}`, 20, 56, 12, 'rgba(226,232,240,.6)', 'left', 700);
      for (const f of floats) {
        f.life += 0.016;
        ctx.globalAlpha = Math.max(0, 1 - f.life / 1.1);
        glowText(ctx, f.text, f.x, f.y - f.life * 34, 20, f.color, 12);
        ctx.globalAlpha = 1;
      }
      floats = floats.filter((f) => f.life < 1.1);
    }

    const loop = rafLoop((dt) => {
      if (paused) return;
      time += dt;
      P.update(dt);
      hintT += dt;
      if (flashT > 0) flashT -= dt * 2;
      for (let r = 0; r < grid.length; r++) for (let c = 0; c < COLS; c++) { const g = grid[r][c]; if (g && g.pop > 0) g.pop = Math.max(0, g.pop - dt * 3.2); }
      if (mode === 'play' && !busy && !swapAnim) {
        idleT += dt;
        if (idleT > 6.5 && !hintCells) {
          const h = findHint();
          if (h) { hintCells = h; hintT = 0; }
          else { shuffle(); idleT = 0; }
        }
      }
      if ((mode === 'won' || mode === 'alldone') && winFx > 0) {
        fnext -= dt;
        if (fnext <= 0) {
          fnext = 0.22; winFx--;
          P.burst(BX + Math.random() * COLS * CELL, BY - 10 + Math.random() * 60, 20, ['#fbbf24', '#f472b6', '#22d3ee', '#a855f7', '#ffffff'], 200, 260, 3);
          audio.beep(700 + Math.random() * 500, 0.09, 'triangle', 0.03);
        }
      }
      if (mode === 'title') {
        board0();
        overlayPanel(ctx, W / 2 - 250, H / 2 - 128, 500, 256);
        glowText(ctx, 'JEWEL QUEST', W / 2, H / 2 - 74, 42, '#a855f7', 26);
        plainText(ctx, 'Match 3+ gems by swapping neighbours. Reach the target before moves run out.', W / 2, H / 2 - 28, 14, '#cbd5e1');
        plainText(ctx, 'Match 4 → LINE BLASTER · Match 5 or L/T cross → COLOR BOMB', W / 2, H / 2 - 6, 13, '#f472b6', 'center', 800);
        plainText(ctx, '12 themed levels · swap a bomb to purge every gem of one colour', W / 2, H / 2 + 16, 13, '#94a3b8');
        glowText(ctx, Math.sin(time * 4) > 0 ? 'TAP TO PLAY' : '· · ·', W / 2, H / 2 + 54, 16, '#22d3ee', 12);
        plainText(ctx, CREDIT, W / 2, H / 2 + 94, 11, 'rgba(148,163,184,.8)');
        return;
      }
      board();
      P.draw(ctx);
      hud();
      if (flashT > 0) { ctx.fillStyle = `rgba(255,255,255,${Math.min(0.35, flashT * 0.35)})`; ctx.fillRect(0, 0, W, H); }
      if (mode === 'won' || mode === 'lost' || mode === 'alldone') {
        overlayPanel(ctx, W / 2 - 230, H / 2 - 118, 460, 236);
        if (mode === 'won') {
          glowText(ctx, `LEVEL ${level + 1} COMPLETE`, W / 2, H / 2 - 66, 32, '#34d399', 22);
          plainText(ctx, THEMES[level].name, W / 2, H / 2 - 36, 13, THEMES[level].neon, 'center', 800);
          plainText(ctx, `Score ${score} · ${moves} moves left`, W / 2, H / 2 - 12, 16, '#e2e8f0', 'center', 800);
          plainText(ctx, `Next: ${THEMES[Math.min(level + 1, THEMES.length - 1)].name} — target ${LEVELS[Math.min(level + 1, LEVELS.length - 1)].target}`, W / 2, H / 2 + 12, 12, '#94a3b8');
          glowText(ctx, Math.sin(time * 4) > 0 ? 'TAP FOR NEXT LEVEL' : '· · ·', W / 2, H / 2 + 46, 15, '#22d3ee', 12);
        } else if (mode === 'alldone') {
          glowText(ctx, 'ALL LEVELS CLEARED!', W / 2, H / 2 - 66, 34, '#fbbf24', 24);
          plainText(ctx, `Final score ${score} — you are a Jewel Master.`, W / 2, H / 2 - 16, 16, '#e2e8f0', 'center', 800);
          glowText(ctx, Math.sin(time * 4) > 0 ? 'TAP TO REPLAY' : '· · ·', W / 2, H / 2 + 40, 15, '#22d3ee', 12);
        } else {
          glowText(ctx, 'OUT OF MOVES', W / 2, H / 2 - 66, 34, '#f472b6', 22);
          plainText(ctx, `Score ${score} / ${LEVELS[level].target}`, W / 2, H / 2 - 16, 16, '#e2e8f0', 'center', 800);
          glowText(ctx, Math.sin(time * 4) > 0 ? 'TAP TO RETRY LEVEL' : '· · ·', W / 2, H / 2 + 40, 15, '#22d3ee', 12);
        }
        plainText(ctx, CREDIT, W / 2, H / 2 + 90, 11, 'rgba(148,163,184,.8)');
      }
    });

    function board0() {
      if (grid.length === 0) { level = 0; makeBoard(); }
      board();
    }

    /* ---------- input ---------- */
    const cellAt = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (W / rect.width);
      const y = (e.clientY - rect.top) * (H / rect.height);
      const c = Math.floor((x - BX) / CELL), r = Math.floor((y - BY) / CELL);
      return r >= 0 && r < ROWS && c >= 0 && c < COLS ? { r, c, x, y } : null;
    };
    let down: { r: number; c: number; x: number; y: number } | null = null;
    const pd = (e: PointerEvent) => {
      audio.unlock();
      idleT = 0; hintCells = null;
      if (mode === 'title') { startLevel(0); return; }
      if (mode === 'won') { startLevel(level + 1); return; }
      if (mode === 'lost') { startLevel(level); return; }
      if (mode === 'alldone') { startLevel(0); return; }
      down = cellAt(e);
    };
    const pu = (e: PointerEvent) => {
      if (mode !== 'play' || !down) { down = null; return; }
      const up = cellAt(e);
      if (!up) { down = null; return; }
      const dx = up.x - down.x, dy = up.y - down.y;
      if (Math.hypot(dx, dy) > 14) {
        const dir = Math.abs(dx) > Math.abs(dy) ? { r: down.r, c: down.c + Math.sign(dx) } : { r: down.r + Math.sign(dy), c: down.c };
        if (dir.r >= 0 && dir.r < ROWS && dir.c >= 0 && dir.c < COLS) trySwap(down, dir);
      } else if (sel && (sel.r !== down.r || sel.c !== down.c)) trySwap(sel, down);
      else sel = down;
      down = null;
    };
    canvas.addEventListener('pointerdown', pd);
    canvas.addEventListener('pointerup', pu);

    return {
      restart() { startLevel(level); },
      stop() { loop.stop(); canvas.removeEventListener('pointerdown', pd); canvas.removeEventListener('pointerup', pu); },
      pause() { paused = !paused; }
    };
  }
};
export default engine;
