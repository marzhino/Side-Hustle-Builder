import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDEAS } from '../functions/api/_library.js';

const norm = s => String(s).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

test('library: every idea has every field, with sensible values', () => {
  for (const i of IDEAS) {
    const n = i.name || '(no name)';
    assert.ok(typeof i.name === 'string' && i.name.trim(), `${n}: name`);
    assert.ok(typeof i.kw === 'string' && i.kw.trim(), `${n}: kw`);
    assert.ok(typeof i.sell === 'string' && i.sell.length > 20, `${n}: sell`);
    assert.ok(typeof i.who === 'string' && i.who.trim(), `${n}: who`);
    assert.ok(typeof i.unit === 'string' && i.unit.trim(), `${n}: unit`);
    assert.ok(typeof i.monthly === 'boolean', `${n}: monthly`);
    assert.ok(Number.isFinite(i.price) && i.price > 0, `${n}: price`);
    assert.ok(Number.isFinite(i.hrs) && i.hrs > 0, `${n}: hrs`);
    assert.ok(Number.isFinite(i.cost) && i.cost >= 0, `${n}: cost`);
    assert.ok(Array.isArray(i.tools) && i.tools.length > 0 && i.tools.every(t => typeof t === 'string' && t.trim()), `${n}: tools`);
  }
});

test('library: no two ideas share a name', () => {
  const seen = new Map();
  for (const i of IDEAS) {
    const k = norm(i.name);
    assert.ok(!seen.has(k), `Duplicate idea name: "${i.name}" and "${seen.get(k)}"`);
    seen.set(k, i.name);
  }
});

test('library: no two ideas describe the same thing word for word', () => {
  const seen = new Map();
  for (const i of IDEAS) {
    const k = norm(i.sell);
    assert.ok(!seen.has(k), `Same description used by "${i.name}" and "${seen.get(k)}"`);
    seen.set(k, i.name);
  }
});

test('library: holds no more than 300 ideas', () => {
  assert.ok(IDEAS.length <= 300, `Library has ${IDEAS.length} ideas; the cap is 300`);
});

test('library: unit plurals read naturally', async () => {
  const { pluralUnit } = await import('../functions/api/_library.js');
  assert.equal(pluralUnit('child'), 'children');
  assert.equal(pluralUnit('person'), 'people');
  assert.equal(pluralUnit('party'), 'parties');
  assert.equal(pluralUnit('class'), 'classes');
  assert.equal(pluralUnit('weekly box'), 'weekly boxes');
  assert.equal(pluralUnit('item sold'), 'items sold');
  assert.equal(pluralUnit('class seat'), 'class seats');
  assert.equal(pluralUnit('day'), 'days');
  assert.equal(pluralUnit('client'), 'clients');
  assert.equal(pluralUnit('child per session'), 'children per session');
  assert.equal(pluralUnit('minute of audio'), 'minutes of audio');
  assert.equal(pluralUnit('thousand leaflets'), 'thousand leaflets');
  assert.equal(pluralUnit('loaf'), 'loaves');
});
