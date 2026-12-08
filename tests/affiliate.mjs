import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

/* Headless tests: affiliate/referral math. */

function loadModule(relPath) {
  const code = ts.transpileModule(readFileSync(relPath, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, {
    exports, module: { exports }, console,
    Math, Number, Array, Object, JSON, String, Boolean, RegExp,
    Set, Map, Date, isFinite, parseInt, parseFloat
  }, { filename: relPath });
  return exports;
}

const {
  isValidRefCode, normalizeRefCode, refCodeFor, tierFor, commissionCents,
  attributionValid, isSelfReferral, payoutState, summarize,
  TIERS, PAYOUT_MIN_CENTS, PAYOUT_WINDOW_DAYS
} = loadModule('src/lib/affiliate.ts');

// codes
assert.equal(isValidRefCode('gv_ab12cd34'), true);
assert.equal(isValidRefCode('gv_AB12CD34'), false, 'codes are lowercase');
assert.equal(isValidRefCode('nope'), false);
assert.equal(isValidRefCode(42), false);
assert.equal(normalizeRefCode('  GV_ab12cd34 '), 'gv_ab12cd34', 'normalize trims + lowercases');
assert.equal(normalizeRefCode('xx'), null);

// deterministic derivation
const code1 = refCodeFor('user-abc');
const code2 = refCodeFor('user-abc');
assert.equal(code1, code2, 'same user → same code');
assert.ok(isValidRefCode(code1), 'derived code is valid');
assert.notEqual(refCodeFor('user-xyz'), code1, 'different user → different code');

// tiers
assert.equal(tierFor(0).id, 'starter');
assert.equal(tierFor(5).id, 'bronze');
assert.equal(tierFor(20).id, 'silver');
assert.equal(tierFor(50).id, 'gold');
assert.equal(tierFor(999).id, 'gold');
assert.ok(TIERS.every((t, i) => i === 0 || t.commissionBps > TIERS[i - 1].commissionBps),
  'commissions strictly increase');

// commission math
const gold = tierFor(50);
assert.equal(commissionCents(10_000, gold), 1500, '15% of $100 = $15');
assert.equal(commissionCents(0, gold), 0);
assert.equal(commissionCents(-5, gold), 0, 'negative rejected');
assert.equal(commissionCents(999, TIERS[0]), 49, 'floored to whole cents');

// attribution window
const t0 = 1_700_000_000_000;
assert.equal(attributionValid(t0, t0 + 1000, t0 + 2000), true);
assert.equal(attributionValid(t0, t0 - 1, t0), false, 'purchase before click rejected');
assert.equal(
  attributionValid(t0, t0 + (PAYOUT_WINDOW_DAYS + 1) * 86_400_000, t0 + 1000),
  false,
  'beyond window rejected'
);
assert.equal(attributionValid('x', 'y', t0), false, 'non-numbers rejected');

// self-referral
assert.equal(isSelfReferral('u1', 'u1'), true);
assert.equal(isSelfReferral('u1', 'u2'), false);

// payout gate
const below = payoutState(1000);
assert.equal(below.status, 'below_minimum');
assert.equal(below.remainingCents, PAYOUT_MIN_CENTS - 1000);
const ready = payoutState(PAYOUT_MIN_CENTS);
assert.equal(ready.status, 'ready');
assert.equal(ready.amountCents, PAYOUT_MIN_CENTS);

// dashboard stats
const s = summarize({
  clicks: 200, signups: 20, sales: 5,
  revenueCents: 25_000, commissionCents: 3_000
});
assert.equal(s.ctr, 0.1, 'CTR 10%');
assert.equal(s.conv, 0.25, 'conversion 25%');
assert.equal(s.epcCents, 15, 'EPC 15¢');
assert.equal(s.aovCents, 5000, 'AOV $50');

const zero = summarize({ clicks: 0, signups: 0, sales: 0, revenueCents: 0, commissionCents: 0 });
assert.equal(zero.ctr, 0, 'no division by zero');

console.log('affiliate: codes, tiers, commissions, window, payouts, stats passed.');
