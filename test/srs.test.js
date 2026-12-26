import { test } from 'vitest';
import assert from 'node:assert/strict';
import { lapse, nextDue, pickSession, review, today } from '../src/srs.js';

const make = (n) => Array.from({ length: n }, (_, i) => ({ key: `p${i}` }));

test('correct answers climb the boxes, a miss resets', () => {
  let card;
  const seen = [];
  for (let i = 0; i < 5; i++) seen.push((card = review(card, true, 100)));
  assert.deepEqual(seen.map((c) => [c.box, c.due - 100]), [[2, 1], [3, 3], [4, 7], [5, 21], [5, 21]]);
  assert.deepEqual(review(card, false, 100), { box: 1, due: 100 });
});

test('a session is capped at 15, misses first, in repertoire order', () => {
  const positions = make(40);
  const cards = { p39: { box: 1, due: 100 }, p38: { box: 3, due: 90 }, p0: { box: 2, due: 101 } };
  const session = pickSession(positions, cards, 100).map((p) => p.key);
  assert.equal(session.length, 15);
  assert.deepEqual(session.slice(-2), ['p38', 'p39']);
  assert.ok(!session.includes('p0'), 'not due yet');
});

test('nextDue', () => {
  const p = make(2);
  assert.equal(nextDue(p, {}, 100), 0);
  assert.equal(nextDue(p, { p0: { box: 2, due: 101 }, p1: { box: 3, due: 103 } }, 100), 1);
  assert.equal(nextDue([], {}, 100), null);
});

test('the day turns over at 4am local time', () => {
  const evening = today(new Date(2026, 5, 10, 23, 30));
  assert.equal(today(new Date(2026, 5, 11, 1, 0)), evening);
  assert.equal(today(new Date(2026, 5, 11, 5, 0)), evening + 1);
});

test('leaving book drops to box 1, once per game', () => {
  const dropped = lapse({ box: 4, due: 107 }, 50, 100);
  assert.deepEqual(dropped, { box: 1, due: 100, game: 50 });
  assert.deepEqual(lapse(undefined, 50, 100), dropped);
  const drilled = review(dropped, true, 100);
  assert.equal(drilled.box, 2);
  assert.equal(lapse(drilled, 50, 100), null);
  assert.equal(lapse(drilled, 60, 100).box, 1);
});
