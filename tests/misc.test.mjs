import test from 'node:test';
import assert from 'node:assert/strict';
import { installFetch, post } from './helpers.mjs';
const checkout = (await import('../functions/api/checkout.js')).onRequestPost;
const ideas = (await import('../functions/api/ideas.js')).onRequestGet;
const mw = (await import('../functions/_middleware.js')).onRequest;
const payEnv = { PADDLE_API_KEY: 'pdl_sdbx_x', PADDLE_CLIENT_TOKEN: 't', PADDLE_ENV: 'sandbox', PADDLE_TEST_PUBLIC: 'yes' };

test('checkout needs the terms box ticked', async () => {
  installFetch({}); const r = await checkout({ request: post({ consent: false }, '40.0.0.1'), env: payEnv });
  assert.equal(r.status, 400);
});
test('sandbox checkout stays hidden from the public unless PADDLE_TEST_PUBLIC=yes', async () => {
  installFetch({}); const r = await checkout({ request: post({ consent: true }, '40.0.0.9'), env: { ...payEnv, PADDLE_TEST_PUBLIC: '' } });
  assert.equal(r.status, 503);
});
test('checkout with payments switched off says so', async () => {
  installFetch({}); const r = await checkout({ request: post({ consent: true }, '40.0.0.2'), env: {} });
  assert.equal(r.status, 503);
});
test('checkout creates one £25 GBP item, quantity locked to 1, with opt-in recorded', async () => {
  const s = {}; installFetch(s);
  const r = await checkout({ request: post({ consent: true, marketing: true, input: { cur: 'NGN', money: 0, hours: 3, target: 500000 } }, '40.0.0.3'), env: payEnv });
  const d = await r.json(); assert.match(d.url, /^\/pay\.html\?_ptxn=txn_/);
  const it = s.lastTxnBody.items[0];
  assert.equal(it.price.unit_price.amount, '2500'); assert.equal(it.price.unit_price.currency_code, 'GBP');
  assert.deepEqual(it.price.quantity, { minimum: 1, maximum: 1 });
  assert.match(s.lastTxnBody.custom_data.marketing_opt_in, /^yes/);
});
test('ideas: unknown language codes fall back to English (no paid translation)', async () => {
  const s = { aiTexts: ['{}'] }; installFetch(s);
  const r = await ideas({ request: new Request('https://x/api/ideas?lang=xx'), env: { ANTHROPIC_API_KEY: 'a' } });
  const d = await r.json(); assert.equal(d.ideas.length, 8); assert.equal(d.translated, true);
  assert.ok(!s.calls.some(c => c.includes('anthropic')));
});
test('ideas: failed translation is reported as translated:false', async () => {
  installFetch({ aiTexts: [], aiFail: true });
  const r = await ideas({ request: new Request('https://x/api/ideas?lang=fr'), env: { ANTHROPIC_API_KEY: 'a' } });
  assert.equal((await r.json()).translated, false);
});
const assets = cfg => ({ fetch: async () => new Response(JSON.stringify(cfg)) });
const page = url => mw({ request: new Request(url), env: { ASSETS: assets(page.cfg) }, next: async () => new Response('SITE') });
test('maintenance on: 503 page with progress and estimate', async () => {
  page.cfg = { on: true, progress: 40, eta: '2 hours' };
  const r = await page('https://x/'); const t = await r.text();
  assert.equal(r.status, 503); assert.match(t, /40% done/); assert.match(t, /2 hours/);
});
test('maintenance: legal and pricing pages stay public', async () => {
  page.cfg = { on: true };
  for (const p of ['/terms', '/privacy.html', '/refunds', '/pricing', '/contact']) assert.equal(await (await page('https://x' + p)).text(), 'SITE', p);
});
test('maintenance switches itself off after its "until" time', async () => {
  page.cfg = { on: true, until: '2000-01-01T00:00:00Z' };
  assert.equal(await (await page('https://x/')).text(), 'SITE');
});
test('maintenance off: normal site', async () => {
  page.cfg = { on: false };
  assert.equal(await (await page('https://x/')).text(), 'SITE');
});
