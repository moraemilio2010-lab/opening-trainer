import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readRepertoire } from '../src/schema.js';

const fixture = () =>
  JSON.parse(readFileSync(new URL('../content/fixtures/placeholder.json', import.meta.url), 'utf8'));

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

test('rejects bad data', () => {
  const broken = (change) => {
    const data = fixture();
    change(data);
    return () => readRepertoire(data);
  };
  assert.throws(broken((d) => (d.nodes[1].play = 'Qh5')), /illegal move "Qh5"/);
  assert.throws(broken((d) => (d.nodes[0].replies.Kd7 = d.nodes[2].fen)), /Kd7 does not lead to/);
  assert.throws(broken((d) => d.nodes.push(d.nodes[1])), /appears twice/);
  assert.throws(broken((d) => (d.color = 'black')), /not black's turn/);
  assert.throws(broken((d) => delete d.nodes[2].why), /no "why"/);
});
