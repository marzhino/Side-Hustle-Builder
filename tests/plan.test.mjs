import test from 'node:test';
import assert from 'node:assert/strict';
import { installFetch, post, goodPlan } from './helpers.mjs';
const { onRequestPost } = await import('../functions/api/plan.js');
const env = { ANTHROPIC_API_KEY: 'a' };
const body = { input: { cur: 'GBP', money: 0, hours: 3, target: 9000, skills: 'driving' } };
let n = 0; const ip = () => '20.0.0.' + (++n);
const call = async (b = body, i = ip()) => { const r = await onRequestPost({ request: post(b, i), env }); return { status: r.status, d: await r.json() }; };

test('good AI plan: returned with SHB sums attached', async () => {
  installFetch({ aiTexts: [JSON.stringify(goodPlan)] });
  const { d } = await call();
  assert.equal(d.source, 'claude'); assert.equal(d.plan.calc.salesNeeded, 360);
});
test('unreadable AI answer twice: falls back to the library, clearly marked, with sums', async () => {
  installFetch({ aiTexts: ['not json at all'] });
  const { d } = await call();
  assert.equal(d.source, 'library'); assert.ok(d.plan.name); assert.ok(d.plan.calc.salesNeeded > 0);
});
test('incomplete AI plan is sent back once and the fixed version is used', async () => {
  installFetch({ aiTexts: [JSON.stringify({ name: 'Half' }), JSON.stringify(goodPlan)] });
  const { d } = await call();
  assert.equal(d.source, 'claude'); assert.equal(d.plan.name, 'Shine Squad');
});
test('AI down: library plan, never an error page', async () => {
  installFetch({ aiTexts: [], aiFail: true });
  const { status, d } = await call();
  assert.equal(status, 200); assert.equal(d.source, 'library');
});
test('too many plans from one visitor in 10 minutes: polite 429', async () => {
  installFetch({ aiTexts: [JSON.stringify(goodPlan)] });
  const me = '30.0.0.1'; let last;
  for (let i = 0; i < 11; i++) last = await call(body, me);
  assert.equal(last.status, 429);
});
