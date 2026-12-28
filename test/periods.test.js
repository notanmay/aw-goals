import assert from 'node:assert/strict';
import test from 'node:test';
import { goalPeriod } from '../web/periods.js';

process.env.TZ = 'America/New_York'; // a place with clock changes

const at = (...parts) => new Date(...parts);
const midnight = { startOfDay: '00:00', startOfWeek: 'Monday' };

test('a week starts on the chosen weekday', () => {
  const sunday = at(2026, 11, 27, 13);
  const monday = goalPeriod({ type: 'week' }, sunday, midnight);
  assert.deepEqual(monday.start, at(2026, 11, 21));
  assert.deepEqual(monday.end, at(2026, 11, 28));
  assert.equal(monday.daysFinished, 6);
  const fromSunday = goalPeriod({ type: 'week' }, sunday, { ...midnight, startOfWeek: 'Sunday' });
  assert.deepEqual(fromSunday.start, at(2026, 11, 27));
});

test('late nights belong to the day before', () => {
  const settings = { startOfDay: '04:00', startOfWeek: 'Monday' };
  assert.deepEqual(goalPeriod({ type: 'day' }, at(2027, 0, 1, 1), settings).start, at(2026, 11, 31, 4));
  assert.deepEqual(goalPeriod({ type: 'month' }, at(2027, 0, 1, 1), settings).start, at(2026, 11, 1, 4));
});

test('months have the right number of days', () => {
  assert.equal(goalPeriod({ type: 'month' }, at(2028, 1, 10), midnight).daysTotal, 29);
  assert.deepEqual(goalPeriod({ type: 'month' }, at(2026, 11, 10), midnight).end, at(2027, 0, 1));
});

test('custom dates include the last day', () => {
  const timeline = { type: 'custom', from: '2027-01-01', to: '2027-02-15' };
  assert.equal(goalPeriod(timeline, at(2027, 0, 5), midnight).daysTotal, 46);
  assert.equal(goalPeriod(timeline, at(2026, 11, 27), midnight).phase, 'upcoming');
  assert.equal(goalPeriod(timeline, at(2027, 1, 15, 23, 59), midnight).phase, 'active');
  assert.equal(goalPeriod(timeline, at(2027, 1, 16), midnight).phase, 'ended');
});

test('clock changes do not shift days', () => {
  const { days } = goalPeriod({ type: 'week' }, at(2026, 2, 10), { ...midnight, startOfWeek: 'Sunday' });
  assert.equal((days[0].end - days[0].start) / 3_600_000, 23);
  assert.ok(days.every((day) => day.start.getHours() === 0));
});
