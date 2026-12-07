import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

/* Headless tests: UGC level validation, bot AI determinism, season/battle-pass math. */

function loadModule(relPath) {
  const code = ts.transpileModule(readFileSync(relPath, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, {
    exports, module: { exports }, console,
    Math, Number, Array, Object, JSON, String, Boolean,
    Set, Map, Date, isFinite, parseInt, parseFloat
  }, { filename: relPath });
  return exports;
}

// ---------- Level editor ----------
{
  const {
    validateLevel, blankLevel, levelHash, MAX_COLS, MAX_ROWS
  } = loadModule('src/lib/level-editor.ts');

  const blank = blankLevel('tester');
  const v0 = validateLevel(blank);
  assert.equal(v0.ok, true, 'blank level validates');
  assert.ok(Array.isArray(v0.warnings), 'warnings array present');

  // hash stability
  assert.equal(levelHash(blank), levelHash(JSON.parse(JSON.stringify(blank))), 'hash is stable');

  // missing spawn rejected
  const noSpawn = { ...blank, cells: blank.cells.map((c) => (c === 4 ? 0 : c)) };
  const v1 = validateLevel(noSpawn);
  assert.equal(v1.ok, false);
  assert.ok(v1.errors.includes('missing_spawn'), 'missing spawn rejected');

  // double spawn rejected
  const cells2 = [...blank.cells];
  cells2[cells2.length - 5] = 4;
  const v2 = validateLevel({ ...blank, cells: cells2 });
  assert.equal(v2.ok, false);
  assert.ok(v2.errors.includes('multiple_spawns'), 'multiple spawns rejected');

  // bad dimensions
  const v3 = validateLevel({ ...blank, cols: MAX_COLS + 1 });
  assert.equal(v3.ok, false);
  assert.ok(v3.errors.includes('bad_cols'), 'oversize cols rejected');

  // cells length mismatch
  const v4 = validateLevel({ ...blank, cells: [1, 2, 3] });
  assert.equal(v4.ok, false);
  assert.ok(v4.errors.includes('cells_length_mismatch'));

  // unreachable coins rejected
  const walled = { ...blank, cols: 7, rows: 5, cells: new Array(35).fill(0) };
  // border
  for (let x = 0; x < 7; x++) { walled.cells[x] = 1; walled.cells[4 * 7 + x] = 1; }
  for (let y = 0; y < 5; y++) { walled.cells[y * 7] = 1; walled.cells[y * 7 + 6] = 1; }
  walled.cells[1 * 7 + 1] = 4; // spawn
  walled.cells[3 * 7 + 5] = 3; // coin behind a full wall column
  walled.cells[2 * 7 + 5] = 1;
  walled.cells[3 * 7 + 5 - 1 + 1] = walled.cells[3 * 7 + 5]; // noop keep
  // wall off the coin completely
  walled.cells[2 * 7 + 5] = 1;
  walled.cells[3 * 7 + 4] = 1;
  walled.cells[4 * 7 + 5] = 1;
  const v5 = validateLevel(walled);
  assert.equal(v5.ok, false, 'unreachable coin rejected');
  assert.ok(v5.errors.includes('unreachable_coins'));

  // tags
  const v6 = validateLevel({ ...blank, tags: ['ok-tag', 'BAD TAG'] });
  assert.equal(v6.ok, false);
  assert.ok(v6.errors.includes('bad_tag'), 'invalid tag rejected');

  // par bounds
  const v7 = validateLevel({ ...blank, par: 1 });
  assert.equal(v7.ok, false);
  assert.ok(v7.errors.includes('bad_par'), 'par below minimum rejected');

  console.log('level-editor: validation, spawn, reachability, tags passed.');
}

// ---------- Bot AI ----------
{
  const { duelBot, PROFILES, mulberry32, gridStep } = loadModule('src/lib/bot-ai.ts');

  const baseObs = {
    self: { x: 200, y: 400, hp: 3, grounded: true },
    foe: { x: 600, y: 400 },
    projectiles: [],
    arenaW: 800,
    arenaH: 450,
    selfId: 'bot',
    tick: 0
  };

  // determinism: same seed → same intent
  const a = duelBot(baseObs, PROFILES.hard, mulberry32(7));
  const b = duelBot(baseObs, PROFILES.hard, mulberry32(7));
  assert.deepEqual(a, b, 'bot is deterministic under same seed');

  // reaction gate: on non-multiple ticks bot idles
  const idle = duelBot({ ...baseObs, tick: 1 }, PROFILES.hard, mulberry32(1));
  assert.equal(idle.action, 'none');
  assert.equal(idle.move, 0, 'reaction gate idles off-cadence');

  // closes distance when foe far
  const act = duelBot({ ...baseObs, tick: 0 }, PROFILES.hard, mulberry32(3));
  assert.equal(act.move, 1, 'bot approaches foe to the right');

  // fires when aligned and in range (many samples → at least one fire)
  let fired = false;
  for (let s = 0; s < 40 && !fired; s++) {
    const i = duelBot({ ...baseObs, tick: 0 }, PROFILES.hard, mulberry32(s));
    if (i.action === 'fire') fired = true;
  }
  assert.ok(fired, 'aligned bot eventually fires');

  // dodges incoming projectile
  let dodged = false;
  for (let s = 0; s < 40 && !dodged; s++) {
    const i = duelBot({
      ...baseObs,
      tick: 0,
      projectiles: [{ x: 180, y: 392, owner: 'foe' }]
    }, PROFILES.hard, mulberry32(s));
    if (i.move !== 0 || i.action === 'jump') dodged = true;
  }
  assert.ok(dodged, 'bot dodges incoming fire');

  // never walks off left edge
  const edge = duelBot({
    ...baseObs,
    self: { ...baseObs.self, x: 25 },
    foe: { x: 700, y: 400 },
    tick: 0
  }, PROFILES.hard, mulberry32(11));
  assert.notEqual(edge.move, -1, 'bot respects left edge');

  // grid step avoids blocked cells
  const blocked = (x, y) => x === 1 && y === 0;
  const step = gridStep({ x: 0, y: 0 }, { x: 2, y: 0 }, blocked);
  assert.ok(!(step.x === 1 && step.y === 0), 'gridStep avoids blocked');

  // easy vs hard reaction cadence
  assert.ok(PROFILES.easy.reactionTicks > PROFILES.hard.reactionTicks, 'easy reacts slower');

  console.log('bot-ai: determinism, reactions, dodge, edges, gridstep passed.');
}

// ---------- Seasons / battle pass ----------
{
  const {
    xpForTier, totalXpForTier, tierFromXp, awardXp, matchXp,
    currentSeason, seasonFraction, defaultPass, rewardsForTier, isActive
  } = loadModule('src/lib/seasons.ts');

  const season = {
    id: 's1', name: 'Neon Rise',
    startsAt: 1_700_000_000_000,
    endsAt: 1_700_000_000_000 + 28 * 86400_000,
    tiers: 50,
    xpPerTier: 500
  };

  // curve monotonic
  assert.ok(xpForTier(5, 500) >= xpForTier(0, 500), 'tier cost never decreases');

  // totalXp / tierFromXp inverse
  const t9 = totalXpForTier(9, 500);
  assert.equal(tierFromXp(t9, 500, 50), 9, 'totalXp for tier 9 maps back to 9');
  assert.equal(tierFromXp(t9 - 1, 500, 50), 8, 'one below stays at 8');

  // awardXp tier-ups (granted across days to respect the 5000 daily cap)
  const start = { xp: 0, tier: 0, premiumUnlocked: false };
  const need10 = totalXpForTier(10, 500);
  let prog = start;
  let allUps = [];
  let remaining = need10;
  while (remaining > 0) {
    const grant = Math.min(5000, remaining);
    const r = awardXp(prog, grant, season);
    prog = r.progress;
    allUps = allUps.concat(r.tierUps);
    remaining -= grant;
  }
  assert.equal(prog.tier, 10, 'cumulative XP grants reach tier 10');
  assert.ok(allUps.length >= 1, 'tier ups reported');
  assert.ok(allUps.includes(10), 'final tier in tierUps');

  // daily cap: single 100k grant is capped at 5000
  const capped = awardXp(start, 100_000, season);
  assert.ok(capped.progress.xp <= 5000, 'daily XP capped at 5000');

  // negative/zero XP ignored
  const same = awardXp(start, -50, season);
  assert.equal(same.progress.xp, 0, 'negative XP ignored');

  // matchXp basics
  const win = matchXp({ won: true, score: 40, durationMs: 90_000, firstWinOfDay: true });
  const loss = matchXp({ won: false, score: 5, durationMs: 30_000 });
  assert.ok(win > loss, 'winning pays more XP');
  assert.ok(win <= 40 + 160 + 60 + 100 + 40, 'XP bounded');

  // season windows
  assert.equal(currentSeason([season], season.startsAt + 1000)?.id, 's1', 'in-season lookup');
  assert.equal(currentSeason([season], season.endsAt + 1), null, 'off-season null');
  assert.equal(isActive(season, season.startsAt + 5), true);
  assert.equal(isActive(season, season.endsAt + 5), false);
  const frac = seasonFraction(season, season.startsAt + (season.endsAt - season.startsAt) / 2);
  assert.ok(Math.abs(frac - 0.5) < 0.01, 'mid-season fraction ~0.5');

  // pass rewards
  const pass = defaultPass();
  assert.equal(pass.length, 50, 'default pass has 50 tiers');
  const tier10 = rewardsForTier(10, pass, false);
  assert.equal(tier10.length, 1);
  assert.equal(tier10[0].premium, null, 'premium hidden without unlock');
  const tier10p = rewardsForTier(10, pass, true);
  assert.ok(tier10p[0].premium, 'premium visible when unlocked');

  console.log('seasons: curve, awards, caps, windows, pass tiers passed.');
}

console.log('progression: all tests passed.');
