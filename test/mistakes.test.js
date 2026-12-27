import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readMistakes } from '../src/mistakes.js';

// Mechanical test data, not chess advice.
const fixture = () => [
  {
    fen: '8/3k4/8/8/4P3/8/8/4K3 w - - 1 2', play: 'Kd2', played: 'Kf2', why: 'A',
    before: { fen: '4k3/8/8/8/4P3/8/8/4K3 b - - 0 1', move: 'Kd7' },
    moveNumber: 2, gameMoves: 30, date: '2026-12-01', game: 'x',
  },
];

test('reads a mistake as a position to drill', () => {
  const [p] = readMistakes(fixture());
  assert.deepEqual([p.move, p.orientation, p.index, p.total, p.line], ['Kd2', 'white', 2, 30, 'My game, 1 Dec']);
  assert.deepEqual(p.lead.lastMove, ['e8', 'd7']);
});

test('rejects bad data', () => {
  const broken = (change) => {
    const data = fixture();
    change(data);
    return () => readMistakes(data);
  };
  assert.throws(broken((d) => (d[0].play = 'Qh5')), /illegal move "Qh5"/);
  assert.throws(broken((d) => (d[0].play = 'Kf2')), /also the best move/);
  assert.throws(broken((d) => (d[0].before.move = 'Kf7')), /does not lead here/);
  assert.throws(broken((d) => d.push(d[0])), /listed twice/);
  assert.throws(broken((d) => delete d[0].why), /no "why"/);
});
