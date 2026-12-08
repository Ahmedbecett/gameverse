import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Word Forge — original GameVerse Studio word-building puzzle.
   Rearrange scrambled letters into the longest valid dictionary word you can find.
   Headless-safe canvas/fx checks. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

const WORDS: string[] = [
  'STAR','MOON','FIRE','WAVE','GLOW','PLAY','GAME','CODE','BYTE','LOCK',
  'WIND','RAIN','GOLD','IRON','BIRD','FISH','TREE','LEAF','ROCK','SAND',
  'NEON','VOLT','BLAZE','FROST','STORM','QUEST','RELIC','RUNE','TALON','WISP',
  'AURORA','COMET','DRAGON','ECLIPSE','FALCON','GALAXY','HARBOR','JUNGLE','KINGDOM','LAGOON',
  'MARBLE','NEXUS','ORACLE','PHOENIX','QUARRY','RAVEN','SABER','TITAN','VALLEY','ZENITH'
];

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let word = 'STAR';
    let tiles: { ch: string; slot: number }[] = [];
    let placed: (string | null)[] = [];
    let found: string[] = [];
    let round = 0, score = 0, best = bestScore.get('word-forge');
    let lives = 3, combo = 0;
    let sel = 0;
    let paused = false, ended = false, started = false;
    let shake = 0, elapsed = 0, revealT = 0;
    let particles: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let floats: { x: number; y: number; text: string; life: number; col: string }[] = [];

    const ROUNDS = 8;

    const scramble = (w: string): string[] => {
      const a = w.split('');
      for (let i = a.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        [a[i], a[j]] = [a[j], a[i]];
      }
      // ensure not already the answer
      if (a.join('') === w && a.length > 1) {
        [a[0], a[a.length - 1]] = [a[a.length - 1], a[0]];
      }
      return a;
    };

    const newRound = () => {
      const pool = WORDS.filter((w) => w.length >= 4 && w.length <= 8);
      word = pool[(Math.random() * pool.length) | 0];
      tiles = scramble(word).map((ch, i) => ({ ch, slot: i }));
      placed = Array(word.length).fill(null);
      sel = 0;
      revealT = 0;
    };

    const reset = () => {
      round = 0; score = 0; lives = 3; combo = 0; found = [];
      paused = false; ended = false; started = false;
      shake = 0; elapsed = 0;
      particles = []; floats = [];
      hooks.onScore(0);
      newRound();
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

    const submitWord = () => {
      const built = placed.join('');
      if (built === word) {
        combo++;
        const pts = 40 * word.length + Math.min(80, combo * 15);
        score += pts;
        found.push(word);
        audio.chord([523, 659, 784, 1047], 0.12, 'triangle', 0.05);
        burst(W / 2, H / 2, '#fde047', 24);
        floats.push({ x: W / 2, y: H / 2, text: `+${pts}`, life: 0.9, col: '#fde047' });
        hooks.onScore(score);
        round++;
        if (round >= ROUNDS) {
          ended = true;
          score += lives * 50;
          if (score > best) { best = score; bestScore.submit('word-forge', score); }
          hooks.onScore(score);
          hooks.onEnd(score);
        } else {
          revealT = 0.8;
        }
      } else if (built.length === word.length) {
        lives--;
        combo = 0;
        shake = 10;
        audio.beep(180, 0.14, 'sawtooth', 0.05, 110);
        floats.push({ x: W / 2, y: H / 2, text: 'Not the word!', life: 0.8, col: '#f43f5e' });
        // clear wrong letters
        for (let i = 0; i < placed.length; i++) {
          if (placed[i] !== word[i]) {
            placed[i] = null;
          }
        }
        hooks.onScore(score);
        if (lives <= 0) {
          ended = true;
          if (score > best) { best = score; bestScore.submit('word-forge', score); }
          hooks.onEnd(score);
        }
      } else {
        audio.beep(240, 0.06, 'sine', 0.03);
      }
    };

    const placeTile = (ti: number) => {
      if (!started || paused || ended || revealT > 0) return;
      const t = tiles[ti];
      if (!t || t.slot >= 0) {
        // remove from slot if selecting placed tile via bank
      }
      // find empty slot
      const empty = placed.findIndex((p) => p === null);
      if (empty === -1) return;
      // find this letter already placed?
      const already = placed.indexOf(t.ch);
      if (already >= 0 && tiles.find((x) => x.ch === t.ch && x.slot === already)) {
        // allow duplicates only if word has duplicates — simple: if same char already placed and word has only one, skip
        const countWord = word.split('').filter((c) => c === t.ch).length;
        const countPlaced = placed.filter((c) => c === t.ch).length;
        if (countPlaced >= countWord) return;
      }
      if (tiles.some((x) => x.slot >= 0 && x.ch === t.ch && tiles.indexOf(x) === ti)) {
        // already using this exact tile
      }
      // mark tile used
      if (t.slot >= 0) return;
      placed[empty] = t.ch;
      t.slot = empty;
      audio.beep(440 + empty * 30, 0.05, 'triangle', 0.035);
      hooks.onScore(score);
    };

    const removeAt = (slot: number) => {
      if (!started || paused || ended || revealT > 0) return;
      if (placed[slot] === null) return;
      const t = tiles.find((x) => x.slot === slot);
      if (t) t.slot = -1;
      placed[slot] = null;
      audio.beep(320, 0.04, 'sine', 0.03);
    };

    const bankIndexAt = (px: number, py: number): number => {
      // bank tiles row near bottom
      const n = tiles.length;
      const tw = 48, gap = 8;
      const totalW = n * tw + (n - 1) * gap;
      const x0 = (W - totalW) / 2;
      const y0 = H - 90;
      if (py < y0 || py > y0 + tw) return -1;
      for (let i = 0; i < n; i++) {
        const x = x0 + i * (tw + gap);
        if (px >= x && px <= x + tw && tiles[i].slot < 0) return i;
      }
      return -1;
    };

    const slotAt = (px: number, py: number): number => {
      const n = placed.length;
      const tw = 52, gap = 8;
      const totalW = n * tw + (n - 1) * gap;
      const x0 = (W - totalW) / 2;
      const y0 = H / 2 - 30;
      if (py < y0 || py > y0 + tw) return -1;
      for (let i = 0; i < n; i++) {
        const x = x0 + i * (tw + gap);
        if (px >= x && px <= x + tw) return i;
      }
      return -1;
    };

    const onPointer = (e: PointerEvent) => {
      if (e.type !== 'pointerdown') return;
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused || revealT > 0) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || rect.width);
      const py = ((e.clientY - rect.top) * H) / (rect.height || rect.height);

      // check buttons area
      if (py > 40 && py < 80) {
        if (px > W / 2 - 120 && px < W / 2 - 20) {
          // SHUFFLE
          const used = tiles.filter((t) => t.slot >= 0);
          const free = tiles.filter((t) => t.slot < 0);
          const letters = free.map((t) => t.ch);
          for (let i = letters.length - 1; i > 0; i--) {
            const j = (Math.random() * (i + 1)) | 0;
            [letters[i], letters[j]] = [letters[j], letters[i]];
          }
          free.forEach((t, i) => { t.ch = letters[i]; });
          audio.beep(500, 0.06, 'triangle', 0.035);
          return;
        }
        if (px > W / 2 + 20 && px < W / 2 + 120) {
          submitWord();
          return;
        }
      }

      const bi = bankIndexAt(px, py);
      if (bi >= 0) { placeTile(bi); return; }
      const si = slotAt(px, py);
      if (si >= 0) { removeAt(si); return; }
    };
    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === 'Enter' || e.key === ' ') { submitWord(); e.preventDefault?.(); return; }
      // keyboard: letters place first matching free tile
      const k = e.key.toUpperCase();
      if (k.length === 1 && k >= 'A' && k <= 'Z') {
        const ti = tiles.findIndex((t) => t.ch === k && t.slot < 0);
        if (ti >= 0) placeTile(ti);
      }
      if (e.key === 'Backspace') {
        for (let i = placed.length - 1; i >= 0; i--) {
          if (placed[i] !== null) { removeAt(i); break; }
        }
      }
    };
    canvas.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 16);
        if (revealT > 0) {
          revealT -= dt;
          if (revealT <= 0) newRound();
        }
        for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.life -= dt; }
        particles = particles.filter((p) => p.life > 0);
        for (const f of floats) { f.y -= 36 * dt; f.life -= dt; }
        floats = floats.filter((f) => f.life > 0);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, 0);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0c0614');
        bg.addColorStop(1, '#1a1030');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        // anvil glow
        const ag = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, 280);
        ag.addColorStop(0, 'rgba(245,158,11,.12)');
        ag.addColorStop(1, 'transparent');
        ctx.fillStyle = ag;
        ctx.fillRect(0, 0, W, H);

        // round pips
        ctx.textAlign = 'center';
        for (let i = 0; i < ROUNDS; i++) {
          ctx.fillStyle = i < round ? '#f59e0b' : i === round ? '#fde047' : 'rgba(148,163,184,.35)';
          ctx.beginPath();
          ctx.arc(W / 2 - (ROUNDS - 1) * 12 + i * 24, 58, 6, 0, Math.PI * 2);
          ctx.fill();
        }

        // buttons
        ctx.fillStyle = 'rgba(15,23,42,.9)';
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(W / 2 - 120, 42, 100, 34, 8) : ctx.rect(W / 2 - 120, 42, 100, 34);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.textBaseline = 'middle';
        ctx.fillText('SHUFFLE', W / 2 - 70, 60);

        ctx.fillStyle = 'rgba(15,23,42,.9)';
        ctx.strokeStyle = '#22d3ee';
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(W / 2 + 20, 42, 100, 34, 8) : ctx.rect(W / 2 + 20, 42, 100, 34);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#22d3ee';
        ctx.fillText('FORGE', W / 2 + 70, 60);

        // slots
        const n = placed.length;
        const tw = 52, gap = 8;
        const totalW = n * tw + (n - 1) * gap;
        const x0 = (W - totalW) / 2;
        const y0 = H / 2 - 30;
        for (let i = 0; i < n; i++) {
          const x = x0 + i * (tw + gap);
          const filled = placed[i] !== null;
          ctx.fillStyle = filled ? 'rgba(245,158,11,.2)' : 'rgba(15,23,42,.85)';
          ctx.strokeStyle = filled ? '#f59e0b' : 'rgba(148,163,184,.5)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(x, y0, tw, tw, 8) : ctx.rect(x, y0, tw, tw);
          ctx.fill(); ctx.stroke();
          if (filled) {
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 26px ui-monospace, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(placed[i]!, x + tw / 2, y0 + tw / 2 + 1);
          }
        }

        // bank
        const free = tiles.filter((t) => t.slot < 0);
        const bn = free.length;
        const btw = 48, bgap = 8;
        const btotal = bn * btw + (bn > 0 ? (bn - 1) * bgap : 0);
        const bx0 = (W - btotal) / 2;
        const by0 = H - 90;
        free.forEach((t, i) => {
          const x = bx0 + i * (btw + bgap);
          const g = ctx.createLinearGradient(x, by0, x, by0 + btw);
          g.addColorStop(0, '#334155');
          g.addColorStop(1, '#1e293b');
          ctx.fillStyle = g;
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(x, by0, btw, btw, 8) : ctx.rect(x, by0, btw, btw);
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#f1f5f9';
          ctx.font = 'bold 24px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(t.ch, x + btw / 2, by0 + btw / 2 + 1);
        });

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.4);
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.9);
          ctx.fillStyle = f.col;
          ctx.font = 'bold 22px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(f.text, f.x, f.y);
        }
        ctx.globalAlpha = 1;

        ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`SCORE ${score}`, 18, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`WORD ${word.length} LETTERS`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = lives <= 1 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText('♥'.repeat(Math.max(0, lives)), W - 18, 32);
        if (combo > 1) {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#fde047';
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.fillText(`COMBO x${combo}`, 18, 54);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 10);
        ctx.restore();
      } else {
        ctx.fillStyle = '#1a1030';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score} Round: ${round} Lives: ${lives}`, 20, 30);
        ctx.fillStyle = '#f59e0b';
        ctx.fillText(`Slots: ${placed.join(' ')}`, 20, 60);
        ctx.fillText(`Bank: ${tiles.filter((t) => t.slot < 0).map((t) => t.ch).join(' ')}`, 20, 90);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('WORD FORGE', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Place letters to spell the hidden word · Enter/FORGE to submit · 8 rounds', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Forge Complete — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${found.length} words forged · Space / Restart` : 'Press P or Pause to resume', W / 2, H / 2 + 26);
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
        if (down && action === 'jump') { if (!started) started = true; else submitWord(); }
      }
    };
  }
};
export default engine;
