import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

// Headless start/tick/stop smoke for Wave 3+4 engines.
function loadEngine(slug) {
  const code = ts.transpileModule(readFileSync(`src/games/engines/${slug}.ts`, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText;
  const events = new Map();
  const add = (key, fn) => events.set(key, fn);
  const remove = (key) => events.delete(key);
  const ctx = new Proxy({}, {
    get: (_t, p) => {
      if (p === 'canvas') return canvas;
      if (p === 'createLinearGradient' || p === 'createRadialGradient') return () => ({ addColorStop() {} });
      if (p === 'measureText') return () => ({ width: 10 });
      if (typeof p === 'string') return () => undefined;
      return undefined;
    },
    set: () => true
  });
  let tick, stopped = false;
  const canvas = {
    addEventListener: add, removeEventListener: remove,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 450 }),
    width: 800, height: 450, style: {}
  };
  const fakeWindow = { addEventListener: add, removeEventListener: remove, devicePixelRatio: 1 };
  const exports = {};
  const math = Object.create(Math);
  math.random = () => 0.37;
  const store = new Map();
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  vm.runInNewContext(code, {
    exports, Math: math, window: fakeWindow, localStorage, document: { hidden: false },
    setTimeout: (fn) => { try { fn(); } catch { /* ignore */ } return 0; },
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    require: (m) => {
      if (m.includes('engine-types')) return {
        setupCanvas: () => ctx, W: 800, H: 450,
        rafLoop: (fn) => { tick = fn; return { stop: () => { stopped = true; } }; }
      };
      if (m.includes('fx')) return {
        audio: { unlock() {}, beep() {}, chord() {} },
        bestScore: { get: () => 0, submit: () => false },
        CREDIT: '© GameVerse Studio — Ahmed Becetti'
      };
      return {};
    }
  });
  return { exports, events, getTick: () => tick, wasStopped: () => stopped };
}

for (const slug of [
  'quantum-fall', 'volt-hopper', 'mine-sweep', 'paddle-clash',
  'neon-runner', 'mole-mayhem', 'beat-drop', 'labyrinth-escape', 'sky-stack',
  'coral-drift', 'glyph-forge', 'turbo-rally', 'orb-defense', 'chess-tactics',
  'ice-break', 'rally-points', 'zombie-block', 'dots-link', 'astro-miner',
  'fruit-slicer', 'tower-king', 'hex-bonds', 'phantom-heist', 'cookie-click',
  'laser-grid', 'kart-rush', 'space-farm', 'neon-mines', 'boss-rush-arena',
  'deep-dive', 'memory-flux', 'siege-archer', 'snake-pit', 'star-lanes',
  'cargo-drop', 'ninja-wall', 'quiz-blitz', 'pipe-dreams', 'meteor-miner',
  'word-forge', 'sky-courier', 'stack-king', 'bubble-raid', 'orb-weaver',
  'void-runner-3d', 'asteroid-drift-3d', 'tower-blocks-3d',
  'rune-collect', 'tap-titan', 'hex-path', 'blaster-bay', 'fruit-fall',
  'sky-stack-deluxe', 'circuit-logic', 'pirate-plunder', 'maze-munch', 'rocket-ride',
  'lantern-light', 'dune-drifter', 'slot-royale', 'hex-blast', 'avalanche-ace',
  'prism-plumber', 'cloud-hopper', 'robo-rescue', 'candy-cascade', 'sub-siege',
  'neon-racer', 'idol-island', 'frost-frenzy', 'orbit-ops', 'dungeon-dash',
  'brick-breaker', 'star-caster', 'bloom-battle', 'word-wright', 'megalodon',
  'rail-runner', 'tap-temple', 'lava-leap', 'space-trader', 'pinball-punk',
  'echo-cave', 'sky-salvage', 'cipher-shock', 'koi-pond', 'metro-merge'
]) {
  const { exports, events, getTick, wasStopped } = loadEngine(slug);
  assert.equal(typeof exports.default?.start, 'function', `${slug} default-exports start`);
  const scores = [], ended = [];
  const game = exports.default.start(
    { addEventListener: (k, f) => events.set(k, f), removeEventListener: (k) => events.delete(k), getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 450 }), width: 800, height: 450, style: {} },
    { onScore: (s) => scores.push(s), onEnd: (s) => ended.push(s) }
  );
  assert.equal(scores[0], 0, `${slug} reset reports 0`);
  assert.equal(typeof game.restart, 'function', `${slug} has restart`);
  assert.equal(typeof game.stop, 'function', `${slug} has stop`);
  const tick = getTick();
  assert.equal(typeof tick, 'function', `${slug} raf loop captured`);
  // drive some frames + a few input events
  for (let i = 0; i < 30; i++) tick(1 / 60);
  for (const [type, fn] of events) {
    try { fn({ type, key: ' ', button: 0, clientX: 400, clientY: 225, preventDefault() {} }); } catch { /* input shapes vary */ }
  }
  for (let i = 0; i < 60; i++) tick(1 / 60);
  assert.ok(ended.length <= 1, `${slug} onEnd at most once per run`);
  game.stop();
  assert.equal(wasStopped(), true, `${slug} loop stopped`);
  assert.equal(events.size, 0, `${slug} listeners cleaned`);
  console.log(`${slug}: start, frames, input, stop/cleanup passed.`);
}
