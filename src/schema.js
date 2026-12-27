// The repertoire file format. This is the only module that reads it.
//
//   { "id", "name", "color": "white" | "black",
//     "reachedBy": [[SAN, ...], ...],   move sequences that enter the opening
//     "plan",                           what to aim for after the opening
//     "nodes": [{ "fen",                a position where you are to move
//                 "play": SAN,          the correct move
//                 "why",                shown after answering
//                 "replies": { SAN: FEN } }] }   opponent's move -> next position
//
// A reply may lead to a FEN with no node: the preparation ends there.

import { Chess } from 'chess.js';

/** The FEN without move counters, so transpositions count as one position. */
export const positionId = (fen) => fen.split(' ').slice(0, 4).join(' ');

/**
 * Returns { id, name, color, reachedBy, plan, positions }, with positions in line
 * order. A line is a path through the nodes until no reply has a node. A
 * position shared by several lines appears once, counted as part of the first.
 * Throws on bad data; it never repairs anything.
 */
export function readRepertoire(data) {
  const { id, name, color, reachedBy, plan } = data;
  const fail = (where, message) => {
    throw new Error(`${id}: ${where}: ${message}`);
  };
  if (!id || !name) fail('file', 'needs an id and a name');
  if (color !== 'white' && color !== 'black') fail('color', 'must be "white" or "black"');
  if (!Array.isArray(reachedBy)) fail('reachedBy', 'must be a list');

  const play = (fen, san, where) => {
    try {
      return new Chess(fen).move(san);
    } catch {
      return fail(where, `illegal move ${JSON.stringify(san)}`);
    }
  };

  // Check every node on its own, and link it to the nodes its replies lead to.
  const nodes = new Map();
  for (const { fen, play: san, why, replies } of data.nodes) {
    const where = `node ${fen}`;
    const pos = positionId(fen);
    if (typeof why !== 'string' || !why) fail(where, 'has no "why"');
    if (new Chess(fen).turn() !== color[0]) fail(where, `it is not ${color}'s turn`);
    const mine = play(fen, san, where);
    const next = Object.entries(replies ?? {}).map(([reply, target]) => {
      const theirs = play(mine.after, reply, `${where} reply`);
      if (positionId(theirs.after) !== positionId(target)) fail(where, `reply ${reply} does not lead to ${target}`);
      return { pos: positionId(target), lead: { fen: mine.after, lastMove: [theirs.from, theirs.to] } };
    });
    // The same board listed twice is a transposition: one position to learn.
    const twin = nodes.get(pos);
    if (!twin) nodes.set(pos, { fen, move: mine.san, why, next });
    else if (twin.move !== mine.san) fail(where, `plays ${mine.san}, but the same position also plays ${twin.move}`);
    else twin.next.push(...next.filter((n) => !twin.next.some((t) => t.pos === n.pos)));
  }

  const positions = new Map();
  function walk(pos, lead, path) {
    if (path.some((p) => p.pos === pos)) fail(`node ${pos}`, 'is reached from itself');
    const { fen, move, why, next } = nodes.get(pos);
    const line = [...path, { pos, fen, move, explanation: why, lead }];
    const known = next.filter((n) => nodes.has(n.pos));
    for (const n of known) walk(n.pos, n.lead, line);
    if (known.length) return;
    line.forEach((p, i) => {
      if (positions.has(p.pos)) return;
      positions.set(p.pos, { ...p, key: `${id}|${p.pos}`, orientation: color, line: name, index: i + 1, total: line.length });
    });
  }

  const targets = new Set([...nodes.values()].flatMap((n) => n.next.map((x) => x.pos)));
  for (const pos of nodes.keys()) if (!targets.has(pos)) walk(pos, undefined, []);
  if (positions.size !== nodes.size) fail('nodes', 'some are only reached from themselves');

  return { id, name, color, reachedBy, plan, positions: [...positions.values()] };
}
