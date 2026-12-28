import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateProgress } from '../web/progress.js';

const HOUR = 3600;
const week = { kind: 'at-least', target: 10 * HOUR, daysTotal: 7, daysFinished: 3, phase: 'active' };
const status = (input) => calculateProgress({ ...week, ...input }).status;

test('works out what is left and the pace needed', () => {
  const result = calculateProgress({ ...week, tracked: 4 * HOUR });
  assert.equal(result.fraction, 0.4);
  assert.equal(result.left, 6 * HOUR);
  assert.equal(result.perDay, 1.5 * HOUR);
  assert.equal(result.status, 'behind');
});

test('goals to reach', () => {
  assert.equal(status({ tracked: 5 * HOUR }), 'on-track');
  assert.equal(status({ tracked: 0, daysFinished: 0 }), 'on-track', 'nobody is behind on the first morning');
  assert.equal(status({ tracked: 10 * HOUR }), 'done');
  assert.equal(status({ tracked: 9 * HOUR, daysFinished: 7, phase: 'ended' }), 'missed');
  assert.equal(status({ tracked: 0, daysFinished: 0, phase: 'upcoming' }), 'upcoming');
});

test('limits to stay under', () => {
  const limit = { kind: 'at-most', target: 3 * HOUR };
  assert.equal(status({ ...limit, tracked: HOUR }), 'within');
  assert.equal(status({ ...limit, tracked: 2.5 * HOUR }), 'close');
  assert.equal(status({ ...limit, tracked: 3 * HOUR }), 'close', 'exactly at the limit is not over it');
  assert.equal(status({ ...limit, tracked: 4 * HOUR }), 'over');
  assert.equal(status({ ...limit, tracked: HOUR, daysFinished: 7, phase: 'ended' }), 'kept');
  assert.equal(calculateProgress({ ...week, ...limit, tracked: 4 * HOUR }).fraction, 1);
});
