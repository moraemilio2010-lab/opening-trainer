// The format of content/mistakes.json, written by scripts/mine-mistakes.js.
//
//   [{ "fen",               a position from a lost game, where the player is to move
//      "play": SAN,         the best move, clearly better than any other
//      "played": SAN,       the mistake
//      "why",               shown after answering
//      "before": { "fen", "move": SAN },   the opponent's move that led here
//      "moveNumber", "gameMoves",          where in the game it happened
//      "date", "game" }]    day (YYYY-MM-DD) and link of the game

import { Chess } from 'chess.js';
import { positionId } from './schema.js';

/** Returns positions in the same shape as readRepertoire. Throws on bad data. */
export function readMistakes(data) {
  const keys = new Set();
  return data.map(({ fen, play, played, why, before, moveNumber, gameMoves, date }) => {
    const fail = (message) => {
      throw new Error(`mistake ${fen}: ${message}`);
    };
    const move = (from, san) => {
      try {
        return new Chess(from).move(san);
      } catch {
        return fail(`illegal move ${JSON.stringify(san)}`);
      }
    };
    if (typeof why !== 'string' || !why) fail('has no "why"');
    const best = move(fen, play);
    if (move(fen, played).san === best.san) fail('the mistake is also the best move');
    const theirs = move(before.fen, before.move);
    if (positionId(theirs.after) !== positionId(fen)) fail(`${before.move} does not lead here`);
    const key = `mistake|${positionId(fen)}`;
    if (keys.has(key)) fail('is listed twice');
    keys.add(key);

    const day = new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    return {
      key,
      fen,
      move: best.san,
      explanation: why,
      orientation: best.color === 'w' ? 'white' : 'black',
      lead: { fen: before.fen, lastMove: [theirs.from, theirs.to] },
      line: `My game, ${day}`,
      index: moveNumber,
      total: gameMoves,
    };
  });
}
