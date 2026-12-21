import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost, onRequestGet } from '../functions/api/remind.js';
const kv = () => { const m = new Map(); return { m, get: async (k, t) => { const v = m.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; }, put: async (k, v) => { m.set(k, v); }, delete: async k => { m.delete(k); } }; };
const TXN = 'txn_01abcdefghijk';
const post = (env, body, qs = '', ip = '1.1.1.' + Math.random()) => onRequestPost({ env, request: new Request('https://x.pages.dev/api/remind' + qs, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip }, body: typeof body === 'string' ? body : JSON.stringify(body) }) });
const seed = () => { const KITS = kv(); KITS.m.set('rem:' + TXN, JSON.stringify({ txn: TXN, email: 'a@b.co', token: 'secret', done: [] })); return { KITS }; };
test('progress and off need the private key', async () => {
  const env = seed();
  assert.equal((await post(env, { txn: TXN, action: 'off' })).status, 403);
  assert.equal((await post(env, { txn: TXN, action: 'progress', k: 'wrong', done: ['0.1'] })).status, 403);
  assert.ok(env.KITS.m.has('rem:' + TXN));
  const r = await post(env, { txn: TXN, action: 'progress', k: 'secret', done: ['0.1', 'bad<x>', '1.2'] });
  assert.equal(r.status, 200);
  assert.deepEqual(JSON.parse(env.KITS.m.get('rem:' + TXN)).done, ['0.1', '1.2']);
  await post(env, { txn: TXN, action: 'off', k: 'secret' });
  assert.ok(!env.KITS.m.has('rem:' + TXN));
});
test('one-click unsubscribe works with a form body', async () => {
  const env = seed();
  const r = await post(env, 'List-Unsubscribe=One-Click', `?stop=${TXN}&k=secret`);
  assert.equal(r.status, 200); assert.ok(!env.KITS.m.has('rem:' + TXN));
});
test('stop link needs the right key', async () => {
  const env = seed();
  await onRequestGet({ env, request: new Request(`https://x/api/remind?stop=${TXN}&k=nope`) });
  assert.ok(env.KITS.m.has('rem:' + TXN));
  const r = await onRequestGet({ env, request: new Request(`https://x/api/remind?stop=${TXN}&k=secret`) });
  assert.match(await r.text(), /Reminders stopped/); assert.ok(!env.KITS.m.has('rem:' + TXN));
});
test('turning on needs consent and a real order number', async () => {
  const env = seed();
  assert.equal((await post(env, { txn: TXN, action: 'on', email: 'a@b.co' })).status, 400);
  assert.equal((await post(env, { txn: 'nope', action: 'on', consent: true })).status, 400);
});
