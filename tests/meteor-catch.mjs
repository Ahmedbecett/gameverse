import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

// Exercise the engine with a deterministic fake canvas/animation loop without a database.
const code = ts.transpileModule(readFileSync('src/games/engines/meteor-catch.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const events = new Map();
const add = (key, fn) => events.set(key, fn);
const remove = (key) => events.delete(key);
const ctx = { fillRect() {}, fillText() {}, beginPath() {}, arc() {}, fill() {} };
let tick, stopped = false;
const canvas = {
  addEventListener: add, removeEventListener: remove,
  getBoundingClientRect: () => ({ left: 0, width: 800 })
};
const fakeWindow = { addEventListener: add, removeEventListener: remove };
const exports = {};
const math = Object.create(Math); math.random = () => 0.1;
vm.runInNewContext(code, { exports, Math: math, window: fakeWindow, require: () => ({
  setupCanvas: () => ctx, W: 800, H: 450,
  rafLoop: fn => { tick = fn; return { stop: () => { stopped = true; } }; }
}) });
const scores = [], ended = [];
const game = exports.default.start(canvas, { onScore: s => scores.push(s), onEnd: s => ended.push(s) });
assert.equal(scores[0], 0);
events.get('pointerdown')({ clientX: 100 });
game.pause(); for (let i = 0; i < 100; i++) tick(0.05);
assert.equal(ended.length, 0, 'pause must stop gameplay');
game.pause(); for (let i = 0; i < 250; i++) tick(0.05);
assert.equal(ended.length, 1, 'three hits end the game exactly once');
game.restart(); assert.equal(scores.at(-1), 0);
events.get('pointerdown')({ clientX: 100 });
for (let i = 0; i < 250; i++) tick(0.05);
assert.equal(ended.length, 2, 'restart begins a new run');
game.stop(); assert.equal(stopped, true); assert.equal(events.size, 0, 'listeners are cleaned up');
console.log('Meteor Catch engine: pause, collision, end, restart and cleanup passed.');
