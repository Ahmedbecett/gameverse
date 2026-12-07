import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const code = ts.transpileModule(readFileSync('src/app/api/webhooks/paypal/route.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
let processed = 0, settled = [], shouldFail = false;
const db = {
  one: async (sql, args) => sql.includes('payment_events') ? null : sql.includes('paypal_order_id') && args[0] === 'paypal-123' ? { id: 'local-order-id' } : null,
  exec: async (sql) => { if (sql.includes('SET processed_at')) processed++; }
};
const store = { settleOrder: async (id) => { settled.push(id); if (shouldFail) throw new Error('simulated'); return { status: 'fulfilled', fulfilled: true }; } };
const next = { NextResponse: { json: (body, init) => ({ body, status: init?.status ?? 200 }) } };
const paypal = { verifyWebhookSignature: async () => true, paypalConfigured: () => true };
const exports = {};
vm.runInNewContext(code, { exports, process: { env: { PAYPAL_WEBHOOK_ID: 'test' } }, console: { error() {} }, require: (name) => {
  if (name === 'next/server') return next;
  if (name === '@/lib/db') return db;
  if (name === '@/lib/store') return store;
  if (name === '@/lib/paypal') return paypal;
  throw new Error(`unexpected import: ${name}`);
} });
const request = (event) => ({ headers: new Headers(), text: async () => JSON.stringify(event) });
let res = await exports.POST(request({ id: 'event-a', event_type: 'PAYMENT.CAPTURE.COMPLETED', resource: { supplementary_data: { related_ids: { order_id: 'paypal-123' } } } }));
assert.equal(res.status, 200); assert.equal(settled[0], 'local-order-id'); assert.equal(processed, 1);
shouldFail = true;
res = await exports.POST(request({ id: 'event-b', event_type: 'CHECKOUT.ORDER.APPROVED', resource: { id: 'paypal-123' } }));
assert.equal(res.status, 500); assert.equal(processed, 1, 'failed settlements remain retryable');
res = await exports.POST(request({ id: 'event-c', event_type: 'PAYMENT.CAPTURE.REFUNDED', resource: { id: 'refund-123' } }));
assert.equal(res.status, 500); assert.equal(processed, 1, 'refund notifications require reconciliation, not a second refund');
console.log('Webhook: PayPal ID mapping, retry and refund safety passed (mocked).');
