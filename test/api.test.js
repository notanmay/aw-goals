import assert from 'node:assert/strict';
import test from 'node:test';
import { activeCategories, buildQuery, categoryPaths, createDayReader, pickBuckets } from '../web/api.js';

test('uses every device, newest first', () => {
  const buckets = {
    w1: { type: 'currentwindow', hostname: 'old', last_updated: '2026-01-01' },
    w2: { type: 'currentwindow', hostname: 'mac', last_updated: '2026-12-01' },
    a2: { type: 'afkstatus', hostname: 'mac', last_updated: '2026-12-01' },
  };
  const devices = pickBuckets(buckets);
  assert.deepEqual(devices, [
    { host: 'mac', window: 'w2', afk: 'a2' },
    { host: 'old', window: 'w1', afk: undefined },
  ]);
  assert.deepEqual(pickBuckets({}), []);

  const query = buildQuery(devices, []).join('\n');
  assert.equal(query.match(/union_no_overlap/g).length, 2);
  assert.equal(query.match(/filter_period_intersect/g).length, 1);
});

test('uses saved categories, and defaults only when there are none', () => {
  const work = { name: ['Work'], rule: { type: 'regex', regex: 'x' } };
  const sets = { category_sets: [{ id: 'a', categories: [work] }], active_set_ids: ['a'] };
  assert.ok(activeCategories({}).length > 5);
  assert.deepEqual(activeCategories({ classes: [work] }), [work]);
  assert.deepEqual(activeCategories(sets), [work]);
  assert.deepEqual(categoryPaths([{ name: ['A', 'B'] }]), [['A'], ['A', 'B']]);
});

test('keeps regex backslashes single and blank rules harmless', () => {
  const query = buildQuery([{ window: 'w' }], [
    { name: ['A'], rule: { type: 'regex', regex: '\\baw-' } },
    { name: ['B'], rule: { type: 'regex', regex: '' } },
  ]).join('\n');
  assert.ok(query.includes('"\\baw-"'));
  assert.ok(query.includes('[["B"],{"type":"none"}]'));
});

test('remembers finished days and skips future ones', async () => {
  const asked = [];
  const read = createDayReader([{ window: 'w' }], [], async (body) => {
    asked.push(body.timeperiods.length);
    return body.timeperiods.map(() => [{ duration: 5, data: { app: 'Code', title: 't' } }]);
  });
  const day = (d) => ({ start: new Date(2026, 11, d), end: new Date(2026, 11, d + 1) });
  const now = new Date(2026, 11, 27, 12);
  const days = [day(26), day(27), day(28), day(27)];
  assert.equal((await read(days, now)).size, 2);
  await read(days, now);
  assert.deepEqual(asked, [2, 1]);
});
