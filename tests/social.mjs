import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

/* Headless tests: social graph (friends/messages/presence) + observability. */

function loadModule(relPath) {
  const code = ts.transpileModule(readFileSync(relPath, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, {
    exports, module: { exports }, console,
    Math, Number, Array, Object, JSON, String, Boolean, RegExp,
    Set, Map, Date, performance: { now: () => Date.now() },
    isFinite, parseInt, parseFloat, process: { env: {} }
  }, { filename: relPath });
  return exports;
}

// ---------- Social ----------
{
  const {
    sanitizeMessage, sendRequest, acceptRequest, friendState,
    isOnline, presenceLabel, conversationOf, unreadCount, markRead,
    suggestFriends, MAX_MESSAGE_LEN, PRESENCE_TTL_MS
  } = loadModule('src/lib/social.ts');

  // message sanitization
  assert.equal(sanitizeMessage('  hello   world  '), 'hello world', 'whitespace collapsed');
  assert.equal(sanitizeMessage(''), null, 'empty rejected');
  assert.equal(sanitizeMessage('   '), null, 'blank rejected');
  assert.equal(sanitizeMessage('x'.repeat(MAX_MESSAGE_LEN + 1)), null, 'overlong rejected');
  assert.equal(sanitizeMessage(42), null, 'non-string rejected');
  assert.equal(sanitizeMessage('ok\nline'), 'ok line', 'newlines collapsed');

  // request lifecycle
  let reqs = [];
  const friends = new Set();
  const blocked = new Set();

  const s1 = sendRequest(reqs, friends, blocked, 'a', 'b');
  assert.equal(s1.ok, true);
  reqs = s1.requests;
  assert.equal(reqs.length, 1);

  const s2 = sendRequest(reqs, friends, blocked, 'a', 'b');
  assert.equal(s2.ok, false);
  assert.equal(s2.error, 'already_pending', 'duplicate pending rejected');

  const s3 = sendRequest(reqs, friends, blocked, 'a', 'a');
  assert.equal(s3.ok, false);
  assert.equal(s3.error, 'self', 'self friend rejected');

  const s4 = sendRequest(reqs, new Set(['b']), blocked, 'a', 'b');
  assert.equal(s4.ok, false);
  assert.equal(s4.error, 'already_friends', 'existing friends rejected');

  const s5 = sendRequest(reqs, friends, new Set(['b']), 'a', 'b');
  assert.equal(s5.ok, false);
  assert.equal(s5.error, 'blocked', 'blocked user rejected');

  const acc = acceptRequest(reqs, friends, 'a', 'b');
  assert.equal(acc.ok, true, 'recipient accepts');
  assert.equal(acc.requests.length, 0, 'request consumed');
  assert.ok(acc.friendIds.has('a'), 'friendship recorded');
  reqs = acc.requests;

  const acc2 = acceptRequest(reqs, friends, 'a', 'b');
  assert.equal(acc2.ok, false);
  assert.equal(acc2.error, 'not_found', 'double accept fails');

  // friend state
  const state = friendState({
    me: 'a', other: 'b',
    friendIds: new Set(['b']),
    requests: [],
    blocked: new Set()
  });
  assert.equal(state, 'friends');

  const pending = friendState({
    me: 'a', other: 'c',
    friendIds: new Set(),
    requests: [{ fromId: 'a', toId: 'c', createdAt: 1 }],
    blocked: new Set()
  });
  assert.equal(pending, 'outgoing');

  // presence
  const now = 1_000_000;
  const fresh = { userId: 'u', state: 'online', lastSeen: now - 1000 };
  const stale = { userId: 'u', state: 'online', lastSeen: now - PRESENCE_TTL_MS - 1 };
  assert.equal(isOnline(fresh, now), true);
  assert.equal(isOnline(stale, now), false, 'TTL expires presence');
  assert.equal(presenceLabel(undefined, now), 'offline');
  assert.equal(
    presenceLabel({ userId: 'u', state: 'in-game', gameSlug: 'neon-snake', lastSeen: now }, now),
    'in-game',
    'in-game label with slug'
  );

  // messages
  const msgs = [
    { id: '1', fromId: 'a', toId: 'b', body: 'hi', at: 2, readAt: null },
    { id: '2', fromId: 'b', toId: 'a', body: 'yo', at: 1, readAt: null },
    { id: '3', fromId: 'a', toId: 'c', body: 'other', at: 3, readAt: null }
  ];
  const conv = conversationOf(msgs, 'a', 'b');
  assert.equal(conv.length, 2, 'conversation filters to pair');
  assert.equal(conv[0].at, 1, 'sorted by time');
  assert.equal(unreadCount(msgs, 'a', 'b'), 1, 'one unread from b');
  const read = markRead(msgs, 'a', 'b', 99);
  assert.equal(unreadCount(read, 'a', 'b'), 0, 'markRead clears unread');

  // suggestions: friends-of-friends
  const graph = new Map([
    ['f1', new Set(['x', 'y', 'a'])],
    ['f2', new Set(['x', 'z'])]
  ]);
  const sugg = suggestFriends('a', new Set(['f1', 'f2']), graph);
  assert.equal(sugg[0].userId, 'x', 'mutual friend ranked first');
  assert.equal(sugg[0].mutuals, 2, 'two mutuals counted');
  assert.ok(!sugg.some((s) => s.userId === 'a'), 'never suggests self');
  assert.ok(!sugg.some((s) => s.userId === 'f1'), 'never suggests existing friends');

  console.log('social: requests, state, presence, messages, suggestions passed.');
}

// ---------- Observability ----------
{
  const { Logger, Metrics, timed, ErrorRate } = loadModule('src/lib/observability.ts');

  const log = new Logger({ cap: 5, minLevel: 'info' });
  log.debug('hidden');
  log.info('started');
  log.warn('slow');
  log.error('boom', { code: 500 });
  assert.equal(log.recent().length, 3, 'debug filtered at info level');
  assert.equal(log.recent('error').length, 1);
  const summary = log.summary();
  assert.equal(summary.byLevel.error, 1);
  assert.ok(summary.lastError?.msg === 'boom');

  // cap evicts oldest
  for (let i = 0; i < 10; i++) log.info(`m${i}`);
  assert.ok(log.recent().length <= 5, 'ring buffer capped');

  const m = new Metrics();
  m.inc('plays');
  m.inc('plays', 4);
  assert.equal(m.counter('plays'), 5, 'counters accumulate');
  m.setGauge('online', 42);
  assert.equal(m.gauge('online'), 42);
  for (const v of [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]) m.observe('lat', v);
  const pct = m.percentiles('lat', [50, 95]);
  assert.ok(pct.p50 >= 40 && pct.p50 <= 70, 'p50 in range');
  assert.ok(pct.p95 >= 90, 'p95 near top');

  // timed success + failure
  await timed(m, 'db', async () => 42);
  assert.equal(m.counter('db.ok'), 1);
  let threw = false;
  try {
    await timed(m, 'db', async () => { throw new Error('x'); });
  } catch { threw = true; }
  assert.ok(threw, 'timed rethrows');
  assert.equal(m.counter('db.error'), 1);
  assert.ok(m.percentiles('db.ms', [50]).p50 >= 0, 'duration recorded');

  const snap = m.snapshot();
  assert.ok(snap.counters.plays === 5);
  assert.ok(snap.histograms.lat.count === 10);

  // error rate window
  const er = new ErrorRate(1000);
  const t = 1_000_000;
  for (let i = 0; i < 19; i++) er.hit(t + i);
  assert.equal(er.shouldAlert(20, t + 50), false, 'under threshold');
  er.hit(t + 30);
  assert.equal(er.shouldAlert(20, t + 50), true, 'at threshold alerts');
  assert.equal(er.rate(t + 5000), 0, 'window slides away');

  console.log('observability: logger, metrics, timed, error-rate passed.');
}

console.log('social+observability: all tests passed.');
