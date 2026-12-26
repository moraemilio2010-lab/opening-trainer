import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readRepertoire } from '../src/schema.js';

// Mechanical test data, not chess advice.
const fixture = () => ({
  id: 'f', name: 'Fixture', color: 'white', reachedBy: [],
  nodes: [
    {
      fen: '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', play: 'e4', why: 'A',
      replies: { Kd7: '8/3k4/8/8/4P3/8/8/4K3 w - - 1 2', Kf7: '8/5k2/8/8/4P3/8/8/4K3 w - - 1 2' },
    },
    { fen: '8/3k4/8/8/4P3/8/8/4K3 w - - 1 2', play: 'Kd2', why: 'B', replies: {} },
    { fen: '8/5k2/8/8/4P3/8/8/4K3 w - - 1 2', play: 'Kf2', why: 'C', replies: {} },
  ],
});

test('walks every branch and returns a shared position once', () => {
  const { positions } = readRepertoire(fixture());
  assert.deepEqual(positions.map((p) => [p.move, p.index, p.total]), [['e4', 1, 2], ['Kd2', 2, 2], ['Kf2', 2, 2]]);
  assert.deepEqual(positions[1].lead.lastMove, ['e8', 'd7']);
  assert.equal(new Set(positions.map((p) => p.key)).size, 3);
});

test('a reply without a node ends the line', () => {
  const data = fixture();
  data.nodes.length = 1;
  assert.deepEqual(readRepertoire(data).positions.map((p) => [p.index, p.total]), [[1, 1]]);
});

test('a position listed twice with other move counters is one position', () => {
  const data = fixture();
  data.nodes.push({ ...data.nodes[1], fen: data.nodes[1].fen.replace('1 2', '3 4') });
  assert.equal(readRepertoire(data).positions.length, 3);
});

test('rejects bad data', () => {
  const broken = (change) => {
    const data = fixture();
    change(data);
    return () => readRepertoire(data);
  };
  assert.throws(broken((d) => (d.nodes[1].play = 'Qh5')), /illegal move "Qh5"/);
  assert.throws(broken((d) => (d.nodes[0].replies.Kd7 = d.nodes[2].fen)), /Kd7 does not lead to/);
  assert.throws(broken((d) => d.nodes.push({ ...d.nodes[1], play: 'Ke2' })), /also plays Kd2/);
  assert.throws(broken((d) => (d.color = 'black')), /not black's turn/);
  assert.throws(broken((d) => delete d.nodes[2].why), /no "why"/);
});
