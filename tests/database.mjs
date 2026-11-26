/* Isolated PostgreSQL-compatible integration test; never connects to production. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const files = readdirSync('migrations').filter((f) => f.endsWith('.sql')).sort();
try {
  for (const f of files) {
    await db.exec('BEGIN');
    try { await db.exec(readFileSync(`migrations/${f}`, 'utf8')); await db.exec('COMMIT'); }
    catch (e) { await db.exec('ROLLBACK'); throw new Error(`${f}: ${e.message}`); }
  }
  const missing = await db.query(`SELECT slug FROM gameverse.games WHERE category_id IS NULL`);
  assert.deepEqual(missing.rows, [], 'fresh migrations should categorize every bundled game');
  assert.equal((await db.query(`SELECT count(*)::int AS n FROM gameverse.games WHERE slug='meteor-catch'`)).rows[0].n, 1);
  // The corrective migration is additive and repeatable.
  await db.exec(readFileSync('migrations/025_catalog_integrity.sql', 'utf8'));

  const user = (await db.query(`INSERT INTO gameverse.users(email) VALUES ('db-test@example.test') RETURNING id`)).rows[0];
  const product = (await db.query(`INSERT INTO gameverse.products(slug,title,price_cents,currency,status) VALUES ('test','Test',500,'USD','published') RETURNING id`)).rows[0];
  const euro = (await db.query(`INSERT INTO gameverse.products(slug,title,price_cents,currency,status) VALUES ('euro','Euro',500,'EUR','published') RETURNING id`)).rows[0];
  const extra = (await db.query(`INSERT INTO gameverse.products(slug,title,price_cents,currency,status) VALUES ('extra','Extra',700,'USD','published') RETURNING id`)).rows[0];
  let failSecondItem = false;
  const dbApi = {
    q: async (sql, args = []) => (await db.query(sql, args)).rows,
    one: async (sql, args = []) => (await db.query(sql, args)).rows[0] ?? null,
    exec: async (sql, args = []) => { await db.query(sql, args); },
    transaction: async (fn) => { let inserts = 0; const client = { query: async (sql, args) => { if (failSecondItem && sql.includes('INSERT INTO gameverse.order_items') && ++inserts === 2) throw new Error('simulated-write-failure'); return db.query(sql, args); } }; await db.exec('BEGIN'); try { const v = await fn(client); await db.exec('COMMIT'); return v; } catch (e) { await db.exec('ROLLBACK'); throw e; } }
  };
  let refundStatus = 'PENDING', capture = 'cap-a';
  const paypal = {
    verifyAndCapture: async (id) => ({ paypalOrderId: id, status: 'COMPLETED', captureId: capture, capturedCents: 500, currency: 'USD', raw: {} }),
    refundCapture: async (id) => ({ refundId: `refund-${id}`, status: refundStatus })
  };
  const money = { discountPct: () => 0, sumItems: items => items.reduce((sum, item) => sum + item.unitCents * item.qty, 0) };
  const code = ts.transpileModule(readFileSync('src/lib/store.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require: (name) => name === './db' ? dbApi : name === './money' ? money : paypal, console });
  const store = exports;
  const actor = { id: user.id, role: 'user', email: 'db-test@example.test', username: null, avatar: null };
  await assert.rejects(store.createOrder(actor, [{ productId: product.id, qty: 1 }, { productId: product.id, qty: 1 }]), /bad-items/);
  await assert.rejects(store.createOrder(actor, [{ productId: product.id, qty: 1.5 }]), /bad-items/);
  await assert.rejects(store.createOrder(actor, [{ productId: product.id, qty: 1 }, { productId: euro.id, qty: 1 }]), /invalid-cart/);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM gameverse.orders')).rows[0].n, 0, 'invalid orders leave no rows');
  failSecondItem = true;
  await assert.rejects(store.createOrder(actor, [{ productId: product.id, qty: 1 }, { productId: extra.id, qty: 1 }]), /simulated-write-failure/);
  failSecondItem = false;
  assert.equal((await db.query('SELECT count(*)::int AS n FROM gameverse.orders')).rows[0].n, 0, 'partial checkout rolls back');
  assert.equal((await db.query('SELECT count(*)::int AS n FROM gameverse.order_items')).rows[0].n, 0);
  const first = await store.createOrder(actor, [{ productId: product.id, qty: 1 }]);
  await db.query(`UPDATE gameverse.orders SET paypal_order_id='pp-a' WHERE id=$1`, [first.id]);
  assert.equal((await store.settleOrder(first.id)).status, 'fulfilled');
  assert.equal((await store.settleOrder(first.id)).status, 'fulfilled');
  assert.equal((await db.query('SELECT count(*)::int AS n FROM gameverse.payments')).rows[0].n, 1);
  const second = await store.createOrder(actor, [{ productId: product.id, qty: 1 }]);
  await db.query(`UPDATE gameverse.orders SET paypal_order_id='pp-b' WHERE id=$1`, [second.id]);
  capture = 'cap-b'; await store.settleOrder(second.id);
  await store.refundOrder(first.id, 'test');
  assert.equal((await db.query('SELECT status FROM gameverse.orders WHERE id=$1', [first.id])).rows[0].status, 'fulfilled', 'pending refund does not revoke');
  refundStatus = 'COMPLETED'; await store.refundOrder(first.id, 'test');
  let library = (await db.query('SELECT * FROM gameverse.library_items WHERE user_id=$1', [user.id])).rows[0];
  assert.equal(library.revoked_at, null, 'another paid order preserves access');
  assert.equal(library.granted_by_order, second.id);
  await store.refundOrder(second.id, 'test');
  library = (await db.query('SELECT * FROM gameverse.library_items WHERE user_id=$1', [user.id])).rows[0];
  assert.notEqual(library.revoked_at, null, 'last refunded purchase revokes access');
  console.log(`Database: ${files.length} fresh migrations, category integrity, checkout validation, settlement and refunds passed.`);
} finally { await db.close(); }
