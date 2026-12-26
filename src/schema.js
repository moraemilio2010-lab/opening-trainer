// PROVISIONAL SCHEMA. CLAUDE.md was not available when this was written, so the
// file format below is an assumption, not the documented one. This is the only
// module that knows the format: to change it, change this file and the fixture.
//
//   {
//     "name": "...", "color": "white" | "black",
//     "start": FEN (optional, default is the initial position),
//     "root": node id,
//     "nodes": { id: { "move": SAN, "explanation": "...",
//                      "replies": [{ "move": SAN, "node": id }] } }
//   }
//
// A node is a position where you are to move. `replies` are the opponent's
// answers to your move, each leading to the next node.

import { Chess, DEFAULT_POSITION } from 'chess.js';

/** The FEN without move counters, so progress is tied to the position itself. */
const positionId = (fen) => fen.split(' ').slice(0, 4).join(' ');

/**
 * Turn one repertoire file into drillable positions, in line order.
 * A line is a path from the root to a leaf. A position shared by several lines
 * is returned once, counted as part of the first. Throws on any bad data.
 */
export function readRepertoire(id, data) {
  const fail = (where, message) => {
    throw new Error(`${id}: ${where}: ${message}`);
  };
  if (data.color !== 'white' && data.color !== 'black') fail('color', 'must be "white" or "black"');

  const play = (fen, san, where) => {
    try {
      return new Chess(fen).move(san);
    } catch {
      return fail(where, `illegal move ${JSON.stringify(san)} in ${fen}`);
    }
  };

  const positions = new Map();
  const reached = new Set();

  function walk(nodeId, fen, lead, path) {
    const node = data.nodes?.[nodeId];
    const where = `node "${nodeId}"`;
    if (!node) fail(where, 'does not exist');
    if (path.some((p) => p.nodeId === nodeId)) fail(where, 'is reached from itself');
    if (typeof node.explanation !== 'string' || !node.explanation) fail(where, 'has no explanation');
    if (new Chess(fen).turn() !== data.color[0]) fail(where, `it is not ${data.color}'s turn`);
    reached.add(nodeId);

    const mine = play(fen, node.move, where);
    const step = {
      nodeId,
      key: `${id}|${positionId(fen)}`,
      fen,
      lead,
      move: mine.san,
      explanation: node.explanation,
      orientation: data.color,
      line: data.name ?? id,
    };
    const line = [...path, step];

    const replies = node.replies ?? [];
    for (const reply of replies) {
      const theirs = play(mine.after, reply.move, `${where} reply`);
      walk(reply.node, theirs.after, { fen: mine.after, lastMove: [theirs.from, theirs.to] }, line);
    }

    if (replies.length === 0) {
      line.forEach((p, i) => {
        const known = positions.get(p.key);
        if (!known) positions.set(p.key, { ...p, index: i + 1, total: line.length });
        else if (known.move !== p.move) {
          fail(`node "${p.nodeId}"`, `plays ${p.move}, but node "${known.nodeId}" plays ${known.move} in the same position`);
        }
      });
    }
  }

  walk(data.root, data.start ?? DEFAULT_POSITION, undefined, []);

  const orphans = Object.keys(data.nodes).filter((n) => !reached.has(n));
  if (orphans.length) fail('nodes', `never reached: ${orphans.join(', ')}`);

  return [...positions.values()];
}
