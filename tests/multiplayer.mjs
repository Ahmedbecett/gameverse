import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

/* Headless unit tests for the multiplayer stack:
   matchmaker pairing, room authority, anti-cheat verdicts. */

function loadModule(relPath, extraMocks = {}) {
  const code = ts.transpileModule(readFileSync(relPath, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, {
    exports,
    module: { exports },
    require: (m) => (m in extraMocks ? extraMocks[m] : {}),
    console,
    Date,
    Math: Object.create(Math),
    Number,
    Array,
    Object,
    Map,
    Set,
    JSON,
    isFinite,
    Number: Object.assign(Object.create(Number), Number)
  }, { filename: relPath });
  return exports;
}

// ---------- Matchmaker ----------
{
  const { Matchmaker, updateElo } = loadModule('src/lib/multiplayer/matchmaker.ts');
  const mm = new Matchmaker();
  const t0 = 1_000_000;
  mm.enqueue({ id: 'a', name: 'A', elo: 1200, joinedAt: t0 });
  mm.enqueue({ id: 'b', name: 'B', elo: 1240, joinedAt: t0 });
  const pairs = mm.tick(t0 + 100);
  assert.equal(pairs.length, 1, 'skill-close players pair immediately');
  assert.equal(pairs[0].a.id, 'a');
  assert.equal(pairs[0].b.id, 'b');
  assert.equal(mm.size(), 0, 'paired players leave the queue');

  // far-apart ELO should NOT pair until window grows or wait expires
  const mm2 = new Matchmaker();
  mm2.enqueue({ id: 'x', name: 'X', elo: 800, joinedAt: t0 });
  mm2.enqueue({ id: 'y', name: 'Y', elo: 2400, joinedAt: t0 });
  assert.equal(mm2.tick(t0 + 500).length, 0, 'wide ELO gap resists early pairing');
  const pairs2 = mm2.tick(t0 + 31_000);
  assert.equal(pairs2.length, 1, '30s wait forces pairing regardless of ELO');

  // duplicate enqueue ignored
  const mm3 = new Matchmaker();
  mm3.enqueue({ id: 'z', name: 'Z', elo: 1000, joinedAt: t0 });
  mm3.enqueue({ id: 'z', name: 'Z', elo: 1000, joinedAt: t0 });
  assert.equal(mm3.size(), 1, 'duplicate id enqueued once');

  // ELO math: winner gains, loser loses
  const [na, nb] = updateElo(1200, 1200, 1);
  assert.ok(na > 1200 && nb < 1200, 'equal-match win shifts ELO both ways');
  console.log('matchmaker: pairing, windows, dedupe, elo passed.');
}

// ---------- Room authority ----------
{
  const roomMod = loadModule('src/lib/multiplayer/room.ts');
  const { Room, applyInputs } = roomMod;
  const room = new Room('r1', [
    { id: 'p1', name: 'One' },
    { id: 'p2', name: 'Two' }
  ]);
  assert.equal(JSON.stringify([...room.playerIds()].sort()), JSON.stringify(['p1', 'p2']), 'room holds both players');
  room.start(0);

  // invalid input rejected (seq must advance)
  room.pushInput('p1', { seq: 0, t: 0, move: 1, action: 'none' });
  room.pushInput('p1', { seq: 0, t: 0, move: 1, action: 'none' }); // stale
  const snap0 = room.step(16);
  assert.equal(snap0.players.find((p) => p.id === 'p1').lastSeq, 0, 'stale seq rejected');

  // forward seq accepted, movement applied
  applyInputs(room, 'p1', [{ seq: 1, t: 0, move: 1, action: 'none' }]);
  const before = snap0.players.find((p) => p.id === 'p1').x;
  let after = before;
  for (let i = 0; i < 10; i++) {
    applyInputs(room, 'p1', [{ seq: 2 + i, t: 0, move: 1, action: 'none' }]);
    const s = room.step(16 + i * 33);
    after = s.players.find((p) => p.id === 'p1').x;
  }
  assert.ok(after > before, 'server-authoritative movement moves the player');

  // absurd move clamped by validation
  room.pushInput('p2', { seq: 5, t: 0, move: 99, action: 'none' });
  const s2 = room.step(400);
  const p2 = s2.players.find((p) => p.id === 'p2');
  assert.equal(p2.lastSeq, 0, 'out-of-range move rejected');

  // jump applies gravity loop without NaN
  applyInputs(room, 'p2', [{ seq: 1, t: 0, move: 0, action: 'jump' }]);
  for (let i = 0; i < 40; i++) room.step(500 + i * 33);
  const s3 = room.snapshot();
  for (const p of s3.players) {
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), 'positions stay finite');
    assert.ok(p.y <= 450 && p.y >= 0, 'player stays in arena vertically');
  }

  // match timeout → finished
  const room2 = new Room('r2', [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }]);
  room2.start(0);
  room2.step(100_000); // > 90s
  assert.equal(room2.snapshot().finished, true, 'match finishes after timeout');
  console.log('room: authority, seq, clamps, physics, timeout passed.');
}

// ---------- Anti-cheat ----------
{
  const { validateScore, detectBotInputs, MessageGate } = loadModule('src/lib/multiplayer/anticheat.ts');

  const good = validateScore({
    playerId: 'u1', engine: 'neon-snake', score: 240,
    durationMs: 60_000, frames: 3500, previousBest: 100
  });
  assert.equal(good.ok, true, 'legit score accepted');
  assert.equal(good.acceptedScore, 240, 'clean score unchanged');

  const wallhack = validateScore({
    playerId: 'u1', engine: 'neon-snake', score: 999_999,
    durationMs: 5_000
  });
  assert.equal(wallhack.ok, false, 'impossible score rejected');
  assert.ok(wallhack.reasons.includes('exceeds_physics_ceiling'));

  const tooFast = validateScore({
    playerId: 'u1', engine: 'cookie-click', score: 50_000,
    durationMs: 2_000
  });
  assert.equal(tooFast.ok, false, 'rate-impossible score rejected');

  const badFrames = validateScore({
    playerId: 'u1', engine: 'neon-snake', score: 100,
    durationMs: 10_000, frames: 60_000
  });
  assert.equal(badFrames.ok, false, 'impossible frame count rejected');

  const suspicious = validateScore({
    playerId: 'u1', engine: 'neon-snake', score: 100,
    durationMs: 10_000, frames: 100
  });
  assert.equal(suspicious.ok, true, 'soft flags keep score but penalize');
  assert.ok(suspicious.acceptedScore < 100, 'suspicious score capped');

  const zeroDur = validateScore({
    playerId: 'u1', engine: 'neon-snake', score: 10, durationMs: 100
  });
  assert.equal(zeroDur.ok, false, 'sub-second runs rejected');

  // bot detection: perfectly regular 50ms inputs
  const regular = Array.from({ length: 60 }, (_, i) => 1_000_000 + i * 50);
  assert.equal(detectBotInputs(regular), true, 'metronome inputs flagged');

  // human jitter
  let seed = 42;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const human = [];
  let t = 1_000_000;
  for (let i = 0; i < 60; i++) { t += 40 + rnd() * 220; human.push(t); }
  assert.equal(detectBotInputs(human), false, 'jittered human inputs pass');

  // message gate floods
  const gate = new MessageGate(5, 1000);
  let allowed = 0;
  for (let i = 0; i < 10; i++) if (gate.allow('u', 5000)) allowed++;
  assert.equal(allowed, 5, 'gate allows exactly maxPerWindow');
  assert.equal(gate.allow('u', 6100), true, 'gate resets next window');
  console.log('anticheat: ceilings, frames, bot-detect, gate passed.');
}

console.log('multiplayer: all tests passed.');
