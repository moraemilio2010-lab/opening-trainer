import { test } from 'vitest';
import assert from 'node:assert/strict';
import { currentStreak, extendStreak } from '../src/streak.js';

test('counts each day once, and a skipped day starts over', () => {
  let s = extendStreak(null, 0, 100);
  s = extendStreak(s, 0, 100);
  assert.deepEqual(s, { days: 1, last: 100 });
  s = extendStreak(s, 0, 101);
  assert.equal(s.days, 2);
  assert.equal(currentStreak(s, 0, 102), 2, 'today is not lost yet');
  assert.equal(currentStreak(s, 0, 103), 0);
  assert.equal(extendStreak(s, 0, 103).days, 1);
});

test('days with nothing due do not break it', () => {
  const s = { days: 4, last: 100 };
  assert.equal(extendStreak(s, 2, 103).days, 5); // due on 103
  assert.equal(extendStreak(s, 2, 104).days, 1);
});
