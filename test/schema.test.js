import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readRepertoire } from '../src/schema.js';

const fixture = () =>
  JSON.parse(readFileSync(new URL('../content/fixtures/placeholder.json', import.meta.url), 'utf8'));

test('walks every branch and returns a shared position once', () => {
  const positions = readRepertoire('f', fixture());
  assert.deepEqual(positions.map((p) => [p.move, p.index, p.total]), [['e4', 1, 2], ['Kd2', 2, 2], ['Kf2', 2, 2]]);
  assert.deepEqual(positions[1].lead.lastMove, ['e8', 'd7']);
  assert.equal(new Set(positions.map((p) => p.key)).size, 3);
});

test('rejects bad data', () => {
  const broken = (change) => {
    const data = fixture();
    change(data);
    return () => readRepertoire('f', data);
  };
  assert.throws(broken((d) => (d.nodes.b.move = 'Qh5')), /node "b": illegal move/);
  assert.throws(broken((d) => (d.nodes.a.replies[0].node = 'x')), /node "x": does not exist/);
  assert.throws(broken((d) => (d.nodes.a.replies[0].node = 'a')), /reached from itself/);
  assert.throws(broken((d) => (d.nodes.a.replies.length = 1)), /never reached: c/);
  assert.throws(broken((d) => (d.color = 'black')), /not black's turn/);
  assert.throws(broken((d) => delete d.nodes.c.explanation), /no explanation/);
});
