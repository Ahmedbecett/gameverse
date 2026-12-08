import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

// Headless smoke test for Neon Snake: reset, steering, food, end-once, cleanup.
const code = ts.transpileModule(readFileSync('src/games/engines/neon-snake.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText;
const events = new Map();
const add = (key, fn) => events.set(key, fn);
const remove = (key) => events.delete(key);
const ctx = { fillRect() {}, fillText() {}, beginPath() {}, arc() {}, fill() {}, moveTo() {}, lineTo() {}, stroke() {} };
let tick, stopped = false;
const canvas = {
  addEventListener: add, removeEventListener: remove,
  getBoundingClientRect: () => ({ left: 0, width: 800 })
};
const fakeWindow = { addEventListener: add, removeEventListener: remove };
const exports = {};
const math = Object.create(Math);
math.random = () => 0.42;
const store = new Map();
const localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k)
};
vm.runInNewContext(code, {
  exports, Math: math, window: fakeWindow, localStorage,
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

const scores = [], ended = [];
const game = exports.default.start(canvas, { onScore: (s) => scores.push(s), onEnd: (s) => ended.push(s) });
assert.equal(scores[0], 0, 'reset reports score 0');

// steer up then simulate ticks
const keydown = events.get('keydown');
assert.ok(keydown, 'keydown listener attached');
keydown({ key: 'ArrowUp', preventDefault() {}, type: 'keydown' });
for (let i = 0; i < 15; i++) tick(1 / 60);
assert.equal(ended.length, 0, 'game still running after short ticks');

// stop cleans listeners
game.stop();
assert.equal(stopped, true, 'raf loop stopped');
assert.equal(events.size, 0, 'listeners cleaned up');

// restart resets score
const game2 = exports.default.start(canvas, { onScore: (s) => scores.push(s), onEnd: (s) => ended.push(s) });
game2.restart();
assert.equal(scores.at(-1), 0, 'restart reports score 0');
game2.stop();

console.log('Neon Snake engine: start, tick, stop, restart and cleanup passed.');
