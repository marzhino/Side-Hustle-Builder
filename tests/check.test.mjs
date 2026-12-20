import test from 'node:test';
import assert from 'node:assert/strict';
import { checkPlan, calcSums, checkKit } from '../functions/api/_check.js';
import { goodPlan, goodKit } from './helpers.mjs';

test('a complete plan passes and SHB recalculates the sums', () => {
  const { ok, plan } = checkPlan(goodPlan, { target: 9000, hours: 3 });
  assert.equal(ok, true);
  assert.equal(plan.calc.salesNeeded, 360);       // 9000 / 25
  assert.equal(plan.calc.hoursAvailable, 66);     // 3 h x 22 days
  assert.equal(plan.calc.hoursNeeded, 540);       // 360 x 1.5 h
  assert.equal(plan.calc.fits, false);            // 540 > 66
  assert.equal(plan.calc.hourlyNeeded, 136);      // 9000 / 66
});
test('ramp figures are capped at 1.2x the target', () => {
  const { plan } = checkPlan(goodPlan, { target: 9000, hours: 3 });
  assert.ok(plan.ramp.every(r => r.v <= 10800));
});
test('missing sections are detected', () => {
  const { ok, missing } = checkPlan({ name: 'X' }, { target: 9000, hours: 3 });
  assert.equal(ok, false);
  for (const k of ['oneLiner', 'whatYouSell', 'straightAnswer', 'prices', 'days']) assert.ok(missing.includes(k), k);
});
test('junk input never throws', () => {
  for (const junk of [null, 42, 'text', [], { prices: 'no', days: {} }]) assert.doesNotThrow(() => checkPlan(junk, { target: 100, hours: 1 }));
});
test('price text like "£1,250/month" is read as a number when mainPrice is missing', () => {
  const c = calcSums({ target: 5000, prices: [{ price: '£1,250/month' }] }, { hours: 2 });
  assert.equal(c.salesNeeded, 4);
});
test('kits need name, 2+ weeks, outreach and a straight answer', () => {
  assert.equal(checkKit(goodKit).ok, true);
  assert.equal(checkKit({ name: 'X', weeks: [] }).ok, false);
});
test('kit fields are always plain strings (no objects or markup objects sneaking through)', () => {
  const { kit } = checkKit({ ...goodKit, name: { evil: 1 }, site: { headline: ['<script>'] } });
  assert.equal(typeof kit.name, 'string');
  assert.equal(typeof kit.site.headline, 'string');
});
