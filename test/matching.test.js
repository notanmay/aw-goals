import assert from 'node:assert/strict';
import test from 'node:test';
import { breakdown, rowsForGoal, timeBy, totalSeconds } from '../web/matching.js';

const rows = [
  { app: 'Code', title: 'leetcode.js', category: ['Work', 'Programming'], seconds: 100 },
  { app: 'Xcode', title: 'App.swift', category: ['Work'], seconds: 50 },
  { app: 'Chrome', title: 'Two Sum - LeetCode', category: ['Uncategorized'], seconds: 30 },
];
const total = (...trackers) => totalSeconds(rowsForGoal(rows, trackers));

test('matches by app, title and category', () => {
  assert.equal(total({ by: 'app', value: 'code' }), 100, 'Code is not Xcode');
  assert.equal(total({ by: 'title', value: 'LeetCode' }), 130);
  assert.equal(total({ by: 'title-exact', value: 'app.swift' }), 50);
  assert.equal(total({ by: 'category', value: ['Work'] }), 150, 'includes subcategories');
  assert.equal(total({ by: 'category', value: ['Work', 'Programming'] }), 100);
});

test('time matching two trackers counts once', () => {
  assert.equal(total({ by: 'app', value: 'Code' }, { by: 'title', value: 'LeetCode' }), 130);
});

test('breaks down by app, or by title within one app, and folds the tail', () => {
  assert.equal(breakdown(rows).field, 'app');
  assert.equal(breakdown(rows.slice(0, 1)).field, 'title');
  const { parts } = breakdown(rows, 1);
  assert.deepEqual(parts.map((part) => [part.name, part.seconds]), [['Code', 100], ['Other', 80]]);
});

test('lists time by app, most used first', () => {
  const rows = [{ app: 'Code', seconds: 5 }, { app: 'Slack', seconds: 7 }, { app: 'Code', seconds: 4 }];
  assert.deepEqual(timeBy('app', rows), [{ name: 'Code', seconds: 9 }, { name: 'Slack', seconds: 7 }]);
});

test('time without a window title counts under the app name', () => {
  const rows = [{ app: 'Calendar', title: 'Calendar', seconds: 5 }, { app: 'Calendar', title: '', seconds: 2 }];
  assert.deepEqual(breakdown(rows), { field: 'title', parts: [{ name: 'Calendar', seconds: 7 }] });
});
