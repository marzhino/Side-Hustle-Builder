import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost as coach } from '../functions/api/coach.js';
import { onRequestPost as run } from '../functions/api/coach-run.js';
import { onRequestPost as subscribe } from '../functions/api/subscribe.js';
import { subItem } from '../functions/api/_coach.js';
const kv = () => { const m = new Map(); return { m, get: async (k, t) => { const v = m.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; }, put: async (k, v) => { m.set(k, v); }, delete: async k => { m.delete(k); }, list: async ({ prefix }) => ({ keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }) }; };
const SUB = 'sub_01abcdefghijkl', TXN = 'txn_01abcdefghijkl';
let subState = 'trialing', mails = [], txnBody = null;
globalThis.fetch = async (url, o = {}) => {
  const u = String(url), j = d => new Response(JSON.stringify(d), { status: 200 });
  if (u.includes('api.resend.com')) { mails.push(JSON.parse(o.body)); return j({ id: 'm1' }); }
  if (u.endsWith('/transactions') && o.method === 'POST') { txnBody = JSON.parse(o.body); return j({ data: { id: TXN } }); }
  if (u.includes('/transactions/' + TXN)) return j({ data: { status: 'completed', subscription_id: SUB, customer_id: 'ctm_1', custom_data: { plan_name: 'Doorstep Shine', plan_line: 'Car washing at home', cur: 'GBP', hours: '3', target: '500', skills: 'cleaning, driving', lang: 'en' } } });
  if (u.includes('/subscriptions/' + SUB)) return j({ data: { status: subState, next_billed_at: '2026-12-28T10:00:00Z', customer_id: 'ctm_1', management_urls: { cancel: 'https://buyer-portal.paddle.com/x', update_payment_method: 'https://buyer-portal.paddle.com/y' } } });
  if (u.includes('/customers/ctm_1')) return j({ data: { email: 'buyer@example.com' } });
  throw new Error('offline ' + u); // the AI is unreachable in tests, so the built-in fallback week is used
};
const env = { KITS: kv(), PADDLE_API_KEY: 'pdl_live_apikey_x', PADDLE_CLIENT_TOKEN: 'live_x', RESEND_API_KEY: 're_x' };
const req = (path, body) => new Request('https://x.pages.dev' + path, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': '9.9.9.' + Math.random() }, body: JSON.stringify(body) });

test('subscribe makes a monthly price with a 7-day trial, and needs consent and a plan', async () => {
  assert.equal((await subscribe({ env, request: req('/api/subscribe', { planName: 'X' }) })).status, 400);
  assert.equal((await subscribe({ env, request: req('/api/subscribe', { consent: true }) })).status, 400);
  const r = await subscribe({ env, request: req('/api/subscribe', { consent: true, planName: 'Doorstep Shine', input: { skills: 'cleaning' } }) });
  assert.match((await r.json()).url, /_ptxn=txn_.*&sub=1/);
  const p = txnBody.items[0].price;
  assert.equal(p.unit_price.amount, '1299'); assert.deepEqual(p.trial_period, { interval: 'day', frequency: 7 }); assert.deepEqual(p.billing_cycle, { interval: 'month', frequency: 1 });
  assert.deepEqual(subItem({ SUB_PRICE_ID: 'pri_01abcdefghijkl' }), { price_id: 'pri_01abcdefghijkl', quantity: 1 });
});
test('start creates the coach, week 1 and a welcome email; the link needs its key', async () => {
  const r = await (await coach({ env, request: req('/api/coach', { action: 'start', txn: TXN }) })).json();
  assert.equal(r.sub, SUB); assert.ok(r.k);
  assert.equal(mails.length, 1); assert.equal(mails[0].to[0], 'buyer@example.com');
  const again = await (await coach({ env, request: req('/api/coach', { action: 'start', txn: TXN }) })).json();
  assert.equal(again.k, r.k); assert.equal(mails.length, 1); // no second welcome
  assert.equal((await coach({ env, request: req('/api/coach', { action: 'get', sub: SUB, k: 'nope' }) })).status, 403);
  const g = await (await coach({ env, request: req('/api/coach', { action: 'get', sub: SUB, k: r.k }) })).json();
  assert.equal(g.status, 'trialing'); assert.equal(g.weeks.length, 1); assert.ok(g.weeks[0].tasks.length >= 3);
  await coach({ env, request: req('/api/coach', { action: 'progress', sub: SUB, k: r.k, done: ['0.0', '0.1', '5.0', 'x'] }) });
  assert.deepEqual(JSON.parse(env.KITS.m.get('coach:' + SUB)).done, ['0.0', '0.1']);
});
test('weekly run waits 7 days, then makes week 2; cancelled subscriptions are removed', async () => {
  const H = Date.prototype.getUTCHours; Date.prototype.getUTCHours = () => 9;
  try {
    let d = await (await run({ env, request: req('/api/coach-run', {}) })).json();
    assert.equal(d.made, 0); assert.equal(d.skipped, 1);
    const r = JSON.parse(env.KITS.m.get('coach:' + SUB)); r.weeks[0].made = '2026-01-01'; env.KITS.m.set('coach:' + SUB, JSON.stringify(r));
    d = await (await run({ env, request: req('/api/coach-run', {}) })).json();
    assert.equal(d.made, 1);
    const r2 = JSON.parse(env.KITS.m.get('coach:' + SUB));
    assert.equal(r2.weeks.length, 2); assert.equal(r2.weeks[1].n, 2); assert.equal(r2.doneTotal, 2); assert.deepEqual(r2.done, []);
    assert.match(mails.at(-1).subject, /Week 2/);
    subState = 'canceled'; r2.weeks[1].made = '2026-01-01'; env.KITS.m.set('coach:' + SUB, JSON.stringify(r2));
    d = await (await run({ env, request: req('/api/coach-run', {}) })).json();
    assert.equal(d.ended, 1); assert.ok(!env.KITS.m.has('coach:' + SUB));
  } finally { Date.prototype.getUTCHours = H; }
});
