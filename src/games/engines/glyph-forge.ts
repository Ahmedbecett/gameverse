import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Glyph Forge — original GameVerse Studio word-forge puzzle.
   Letters rise from the forge; tap them in order to form words before they
   overheat. Valid dictionary subset, combo heat meter, perfect spelling bonuses.
   Defensive canvas/fx checks for headless tests. */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

/* Compact built-in word list — enough for satisfying short-word runs. */
const WORDS = new Set((
  'ace act add age ago aid aim air ale all and ant any ape arc ark art ash ask ate ' +
  'awe axe bad bag bar bat bay bed bee bet bib big bin bit boa bog bow box boy bun bus ' +
  'buy cab can cap car cat cod cog cop cot cow cry cub cue cup cut dab dam day den dew ' +
  'dig dim din dip doe dog dot dry dub dud due duo dye eat eel egg ego elf elk emu end era ' +
  'eve ewe eye fan far fat fax fed fee few fig fin fir fit fix flu fly foe fog fox fun fur ' +
  'gag gap gas gel gem get gig gin gum gun gut guy gym had hag ham has hat hay hem hen her ' +
  'hew hex hid him hip his hit hoe hog hop hot how hub hue hum hut ice icy ill imp ink inn ' +
  'ion ire its jab jam jar jaw jet jig job jog jot joy jug jut keg key kid kit lab lad lag ' +
  'lap law lax lay led leg let lid lie lip lit lob log lot low mad man map mat maw may men ' +
  'met mid mix mob mop mud mug nab nag nap net new nib nil nip nod nor not now nun nut oak ' +
  'oar oat odd ode off oil old one opt orb ore our out owe owl own pad pal pan par pat paw ' +
  'pay pea peg pen pep per pet pew pie pig pin pit ply pod pop pot pro pry pub pun pup put ' +
  'rag ram ran rap rat raw ray red rib rid rig rim rip rob rod roe rot row rub rug rum run ' +
  'rut sad sag sap sat saw say sea see set sew she shy sin sip sir sit six ski sky sly sob ' +
  'sod son sow soy spa spy sty sub sue sum sun tab tad tag tan tar tax tea tee ten the thy ' +
  'tic tie tin tip toe ton too top tot tow toy try tub tug two urn use van vat vet via vim ' +
  'vow wad wag war was wax way web wed wee wet who why wig win wit woe wok won woo wow wry ' +
  'yak yam yap yaw yes yet yew yin yip you zag zap zip zoo'
).split(/\s+/));

type Tile = { ch: string; x: number; y: number; alive: boolean };

const engine: EngineModule = {
  start(canvas, hooks) {
    const ctx = setupCanvas(canvas);
    const rich = typeof (ctx as Partial<CanvasRenderingContext2D>).save === 'function'
      && typeof (ctx as Partial<CanvasRenderingContext2D>).createLinearGradient === 'function';

    let tiles: Tile[] = [];
    let current: string[] = [];
    let score = 0, best = bestScore.get('glyph-forge');
    let wordsFound = 0, combo = 0, heat = 0, misses = 0;
    let spawnT = 0.6, elapsed = 0, level = 1;
    let paused = false, ended = false, started = false;
    let shake = 0, flashT = 0, lastWord = '', lastWordT = 0;
    let sparks: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

    const MAX_TILES = 10;
    const HEAT_MAX = 100;
    const MAX_MISSES = 6;
    const ROW_Y = [140, 200, 260, 320];
    const COL_X = Array.from({ length: 8 }, (_, i) => 70 + i * 90);

    const burst = (bx: number, by: number, col: string, n: number) => {
      if (!rich) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = 50 + (i % 4) * 30;
        sparks.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4, col });
      }
      if (sparks.length > 140) sparks.splice(0, sparks.length - 140);
    };

    const randomLetter = () => {
      const bag = 'EEEEEEEEEEEEAAAAAAAAAIIIIIIIIIOOOOOOOONNNNNNRRRRRRTTTTTTLLLLSSSSUUUUDDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ';
      return bag[(Math.random() * bag.length) | 0];
    };

    const spawnTile = () => {
      if (tiles.filter((t) => t.alive).length >= MAX_TILES) return;
      const col = (Math.random() * COL_X.length) | 0;
      const row = (Math.random() * ROW_Y.length) | 0;
      // avoid stacking exactly
      if (tiles.some((t) => t.alive && Math.abs(t.x - COL_X[col]) < 8 && Math.abs(t.y - ROW_Y[row]) < 8)) return;
      tiles.push({ ch: randomLetter(), x: COL_X[col], y: ROW_Y[row], alive: true });
    };

    const reset = () => {
      tiles = []; current = [];
      score = 0; wordsFound = 0; combo = 0; heat = 0; misses = 0;
      spawnT = 0.4; elapsed = 0; level = 1;
      paused = false; ended = false; started = false;
      shake = 0; flashT = 0; lastWord = ''; lastWordT = 0;
      sparks = [];
      hooks.onScore(0);
      for (let i = 0; i < 6; i++) spawnTile();
    };

    const endRun = () => {
      ended = true;
      audio.chord([330, 262, 196], 0.22, 'sawtooth', 0.05);
      if (score > best) { best = score; bestScore.submit('glyph-forge', score); }
      hooks.onEnd(score);
    };

    const tapTile = (i: number) => {
      if (!started || paused || ended) return;
      audio.unlock();
      const t = tiles[i];
      if (!t || !t.alive) return;
      if (current.length >= 8) return;
      t.alive = false;
      current.push(t.ch);
      audio.beep(440 + current.length * 40, 0.05, 'triangle', 0.04);
      flashT = 0.1;
    };

    const submitWord = () => {
      if (!started || paused || ended) return;
      audio.unlock();
      const word = current.join('').toLowerCase();
      current = [];
      if (word.length < 3) {
        misses++;
        combo = 0;
        audio.beep(160, 0.1, 'square', 0.04);
        shake = 5;
        if (misses >= MAX_MISSES) endRun();
        hooks.onScore(score);
        return;
      }
      if (WORDS.has(word)) {
        const len = word.length;
        const pts = len * len * 5 + Math.min(100, combo * 10);
        score += pts;
        combo++;
        wordsFound++;
        lastWord = word.toUpperCase();
        lastWordT = 1.2;
        heat = Math.max(0, heat - 18); // good words cool the forge
        audio.chord([523, 659, 784], 0.12, 'triangle', 0.05);
        burst(W / 2, 90, '#fde047', 16);
        if (wordsFound % 5 === 0) level++;
        hooks.onScore(score);
        if (score > best) best = score;
      } else {
        misses++;
        combo = 0;
        heat = Math.min(HEAT_MAX, heat + 14);
        audio.beep(140, 0.14, 'sawtooth', 0.05, 80);
        shake = 8;
        if (misses >= MAX_MISSES || heat >= HEAT_MAX) endRun();
        hooks.onScore(score);
      }
      // respawn tapped tiles
      spawnTile(); spawnTile();
    };

    const backspace = () => {
      if (!current.length || paused || ended) return;
      current.pop();
      audio.beep(300, 0.04, 'square', 0.03);
    };

    const onPointer = (e: PointerEvent) => {
      if (e.type !== 'pointerdown') return;
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      if (paused) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) * W) / (rect.width || W);
      const py = ((e.clientY - rect.top) * H) / (rect.height || H);

      // buttons: submit (right), backspace (left of submit)
      if (py > H - 70 && py < H - 20) {
        if (px > W - 200 && px < W - 40) { submitWord(); return; }
        if (px > W - 320 && px < W - 210) { backspace(); return; }
      }

      for (let i = 0; i < tiles.length; i++) {
        const t = tiles[i];
        if (!t.alive) continue;
        if (Math.abs(px - t.x) < 34 && Math.abs(py - t.y) < 30) {
          tapTile(i);
          return;
        }
      }
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key.length === 1 || e.key === 'Enter') { started = true; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === 'Enter') { submitWord(); return; }
      if (e.key === 'Backspace') { backspace(); return; }
      if (e.key === 'Escape') { current = []; return; }
      if (/^[a-zA-Z]$/.test(e.key)) {
        const ch = e.key.toUpperCase();
        const idx = tiles.findIndex((t) => t.alive && t.ch === ch);
        if (idx >= 0) tapTile(idx);
      }
    };
    canvas.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', key);

    const loop = rafLoop((dt) => {
      if (!paused && !ended && started) {
        elapsed += dt;
        level = 1 + Math.floor(wordsFound / 5);
        shake = Math.max(0, shake - dt * 16);
        if (flashT > 0) flashT -= dt;
        if (lastWordT > 0) lastWordT -= dt;
        // heat slowly rises with time
        heat = Math.min(HEAT_MAX, heat + dt * (1.2 + level * 0.35));

        spawnT -= dt;
        if (spawnT <= 0) {
          spawnTile();
          spawnT = Math.max(0.5, 1.4 - level * 0.08);
        }

        if (heat >= HEAT_MAX) endRun();

        for (const sp of sparks) { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 180 * dt; sp.life -= dt; }
        sparks = sparks.filter((sp) => sp.life > 0);
        hooks.onScore(score);
      }

      if (rich) {
        ctx.save();
        if (shake > 0.2) ctx.translate(Math.sin(elapsed * 60) * shake, Math.cos(elapsed * 52) * shake * 0.5);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#1a0a08');
        bg.addColorStop(0.4, '#0f1228');
        bg.addColorStop(1, '#050816');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // forge glow at bottom
        const forge = ctx.createLinearGradient(0, H - 100, 0, H);
        const heatCol = heat > 70 ? 'rgba(244,63,94,' : heat > 40 ? 'rgba(251,146,60,' : 'rgba(34,211,238,';
        forge.addColorStop(0, heatCol + '0)');
        forge.addColorStop(1, heatCol + '0.35)');
        ctx.fillStyle = forge;
        ctx.fillRect(0, H - 100, W, 100);

        // heat bar
        ctx.fillStyle = 'rgba(148,163,184,.25)';
        ctx.fillRect(20, 50, W - 40, 12);
        const hg = ctx.createLinearGradient(20, 0, W - 20, 0);
        hg.addColorStop(0, '#22d3ee');
        hg.addColorStop(0.6, '#fde047');
        hg.addColorStop(1, '#f43f5e');
        ctx.fillStyle = hg;
        ctx.fillRect(20, 50, (W - 40) * (heat / HEAT_MAX), 12);
        ctx.strokeStyle = 'rgba(255,255,255,.3)';
        ctx.strokeRect(20, 50, W - 40, 12);

        // current word
        const word = current.join('');
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 34px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = word ? 14 : 0;
        ctx.fillText(word || '…', W / 2, 95);
        ctx.shadowBlur = 0;

        // tiles
        for (const t of tiles) {
          if (!t.alive) continue;
          const g = ctx.createLinearGradient(t.x - 30, t.y - 28, t.x + 30, t.y + 28);
          g.addColorStop(0, '#1e293b');
          g.addColorStop(1, '#0f172a');
          ctx.fillStyle = g;
          ctx.strokeStyle = flashT > 0 ? '#22d3ee' : 'rgba(56,189,248,.7)';
          ctx.lineWidth = 2;
          ctx.shadowColor = '#22d3ee';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(t.x - 30, t.y - 28, 60, 56, 10) : ctx.rect(t.x - 30, t.y - 28, 60, 56);
          ctx.fill();
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#e2e8f0';
          ctx.font = 'bold 28px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(t.ch, t.x, t.y + 2);
        }

        for (const sp of sparks) {
          ctx.globalAlpha = Math.max(0, sp.life / 0.4);
          ctx.fillStyle = sp.col;
          ctx.beginPath(); ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        if (lastWordT > 0) {
          ctx.globalAlpha = Math.min(1, lastWordT);
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 28px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`✓ ${lastWord}`, W / 2, H / 2 - 40);
          ctx.globalAlpha = 1;
        }

        // buttons
        const btn = (x: number, w: number, label: string, col: string) => {
          ctx.fillStyle = 'rgba(15,23,42,.9)';
          ctx.strokeStyle = col;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(x, H - 70, w, 50, 12) : ctx.rect(x, H - 70, w, 50);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.font = '700 16px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, x + w / 2, H - 45);
        };
        btn(W - 200, 160, 'FORGE ⏎', '#22d3ee');
        btn(W - 320, 100, '⌫', '#94a3b8');

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`SCORE ${score}`, 20, 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText(`WORDS ${wordsFound} · L${level}`, W / 2, 32);
        ctx.textAlign = 'right';
        ctx.fillStyle = misses >= MAX_MISSES - 2 ? '#f43f5e' : '#94a3b8';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`✕ ${misses}/${MAX_MISSES}`, W - 20, 32);
        if (combo > 1) {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#fde047';
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.fillText(`COMBO x${combo}`, 20, 32 + 22);
        }
        ctx.textAlign = 'right';
        ctx.font = '500 11px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(148,163,184,.55)';
        ctx.fillText(CREDIT, W - 14, H - 6);
        ctx.restore();
      } else {
        ctx.fillStyle = '#0f1228';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#b9c8ff';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score}  Word: ${current.join('')}`, 20, 30);
      }

      if (!started) {
        ctx.fillStyle = 'rgba(4,7,20,.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('GLYPH FORGE', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText('Tap letters (or type) · Enter to forge · 3+ letter English words', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        ctx.fillStyle = 'rgba(4,7,20,.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ended ? `Forge Cooled — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px system-ui, sans-serif';
        ctx.fillText(ended ? `${wordsFound} words · Tap or press Space / Restart` : 'Press P or Pause to resume', W / 2, H / 2 + 26);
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
        if (action === 'jump') submitWord();
      }
    };
  }
};
export default engine;
