import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeKV, goodKit, installFetch, post, paidTxn } from './helpers.mjs';
const { onRequestPost } = await import('../functions/api/build.js');
const env = kv => ({ PADDLE_API_KEY: 'pdl_sdbx_x', PADDLE_CLIENT_TOKEN: 't', ANTHROPIC_API_KEY: 'a', ...(kv ? { KITS: kv } : {}) });
const call = async (e, body, ip) => { const r = await onRequestPost({ request: post(body, ip), env: e }); return { status: r.status, d: await r.json() }; };
let n = 0; const ip = () => '10.0.0.' + (++n); // new visitor per test, so request limits don't interfere
const T = { txn: 'txn_01testtesttesttest' };

test('unpaid order: no kit, clear message', async () => {
  const s = { txn: paidTxn({ status: 'ready' }), aiTexts: [JSON.stringify(goodKit)] }; installFetch(s);
  const { status, d } = await call(env(fakeKV()), T, ip());
  assert.equal(status, 402); assert.match(d.error, /not been paid/);
});
test('invalid order number is rejected without calling Paddle', async () => {
  const s = { txn: paidTxn(), aiTexts: [] }; installFetch(s);
  const { status } = await call(env(fakeKV()), { txn: 'nope' }, ip());
  assert.equal(status, 400); assert.equal(s.calls.length, 0);
});
test('paid order: kit built, saved first, then order marked built', async () => {
  const kv = fakeKV(); const s = { txn: paidTxn(), aiTexts: [JSON.stringify(goodKit)] }; installFetch(s);
  const { status, d } = await call(env(kv), T, ip());
  assert.equal(status, 200); assert.equal(d.kit.name, 'Shine Squad'); assert.equal(d.saved, true);
  assert.ok(kv.m.has('kit:txn_01testtesttesttest')); assert.ok(!kv.m.has('lock:txn_01testtesttesttest'));
  assert.ok(s.txn.custom_data.built);
});
test('refresh while the kit is being made: told to wait, no second build', async () => {
  const kv = fakeKV(); kv.m.set('lock:txn_01testtesttesttest', String(Date.now()));
  const s = { txn: paidTxn(), aiTexts: [JSON.stringify(goodKit)] }; installFetch(s);
  const { status, d } = await call(env(kv), T, ip());
  assert.equal(status, 202); assert.equal(d.building, true);
  assert.ok(!s.calls.some(c => c.includes('anthropic')));
});
test('kit saved but order not marked (earlier hiccup): returns the saved kit, no new AI build', async () => {
  const kv = fakeKV(); kv.m.set('kit:txn_01testtesttesttest', JSON.stringify(goodKit));
  const s = { txn: paidTxn(), aiTexts: ['{}'] }; installFetch(s);
  const { status, d } = await call(env(kv), T, ip());
  assert.equal(status, 200); assert.equal(d.kit.name, 'Shine Squad');
  assert.ok(!s.calls.some(c => c.includes('anthropic'))); assert.ok(s.txn.custom_data.built);
});
test('AI fails: payment safe, lock released so a refresh can retry', async () => {
  const kv = fakeKV(); const s = { txn: paidTxn(), aiTexts: [], aiFail: true }; installFetch(s);
  const { status, d } = await call(env(kv), T, ip());
  assert.equal(status, 503); assert.match(d.error, /payment is safe/);
  assert.ok(!kv.m.has('lock:txn_01testtesttesttest')); assert.ok(!s.txn.custom_data.built);
});
test('AI sends an incomplete kit, then a complete one: the complete one is used', async () => {
  const s = { txn: paidTxn(), aiTexts: [JSON.stringify({ name: 'X' }), JSON.stringify(goodKit)] }; installFetch(s);
  const { status, d } = await call(env(fakeKV()), T, ip());
  assert.equal(status, 200); assert.equal(d.kit.name, 'Shine Squad');
});
test('storage down: kit still shown, but flagged as not backed up', async () => {
  const s = { txn: paidTxn(), aiTexts: [JSON.stringify(goodKit)] }; installFetch(s);
  const { status, d } = await call(env(fakeKV({ failPut: true })), T, ip());
  assert.equal(status, 200); assert.equal(d.saved, false);
});
test('already built: asks for email; wrong email refused; right email returns the exact saved kit', async () => {
  const kv = fakeKV(); kv.m.set('kit:txn_01testtesttesttest', JSON.stringify(goodKit));
  const s = { txn: paidTxn({ custom_data: { built: 'x', built_name: 'Shine Squad', cur: 'GBP' } }), aiTexts: ['{}'] }; installFetch(s);
  assert.equal((await call(env(kv), T, ip())).d.needEmail, true);
  const wrong = await call(env(kv), { ...T, email: 'other@example.com' }, ip());
  assert.equal(wrong.d.wrong, true);
  const right = await call(env(kv), { ...T, email: '  BUYER@example.com ' }, ip());
  assert.equal(right.d.kit.name, 'Shine Squad'); assert.equal(right.d.again, true);
  assert.ok(!s.calls.some(c => c.includes('anthropic')));
});
test('refunded order cannot reopen the kit', async () => {
  const s = { txn: paidTxn({ details: { totals: { total: '2500' }, adjusted_totals: { total: '0' } } }), aiTexts: [] }; installFetch(s);
  const { status, d } = await call(env(fakeKV()), T, ip());
  assert.equal(status, 410); assert.equal(d.refunded, true);
});
test('no storage connected: re-makes are capped at 3', async () => {
  const s = { txn: paidTxn({ custom_data: { built: 'x', remakes: '3', cur: 'GBP' } }), aiTexts: [JSON.stringify(goodKit)] }; installFetch(s);
  const { status } = await call(env(null), { ...T, email: 'buyer@example.com' }, ip());
  assert.equal(status, 429);
});
