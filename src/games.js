// Compares games from Chess.com with the repertoire. No DOM, no storage.

import { Chess, DEFAULT_POSITION } from 'chess.js';
import { positionId } from './schema.js';

export const PLAYER = 'pinguinchess123';

/** One month of games. A month without an archive answers 404: no games. */
export async function fetchGames(year, month, player = PLAYER) {
  const url = `https://api.chess.com/pub/player/${player}/games/${year}/${String(month).padStart(2, '0')}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (response.status === 404) return [];
  if (!response.ok) throw new Error(`Chess.com answered ${response.status}`);
  return (await response.json()).games;
}

/** The moves live only in the PGN, after the headers, mixed with clock comments. */
export function readSans(pgn) {
  return pgn
    .slice(pgn.indexOf('\n\n'))
    .replace(/\{[^}]*\}/g, ' ')
    .split(/\s+/)
    .filter((token) => token && !/^(\d+\.+|1-0|0-1|1\/2-1\/2|\*)$/.test(token));
}

export function replay(sans) {
  const chess = new Chess();
  return sans.map((san) => chess.move(san));
}

/**
 * Sorts the player's games into one report per repertoire:
 *   divergences  the player left book: { game, position, moveNumber, played }
 *   followed     every known position was answered with the prepared move
 *   uncovered    the game entered the opening, but no position of it is known
 * Several repertoires can share a move order. Each game is judged once, by the
 * one that knows its earliest position. Positions are matched by board, so a
 * transposition back into book counts.
 */
export function compareGames(games, repertoires, player = PLAYER) {
  const books = repertoires.map(({ name, color, reachedBy, positions }) => ({
    color,
    reachedBy,
    positions: new Map(positions.map((p) => [p.pos, p])),
    report: { name, reached: 0, divergences: [], followed: [], uncovered: [] },
  }));

  for (const game of games) {
    if (game.rules !== 'chess' || game.initial_setup !== DEFAULT_POSITION) continue;
    const color = ['white', 'black'].find((c) => game[c].username.toLowerCase() === player);
    const sans = readSans(game.pgn);
    const entered = books.filter(
      (b) => b.color === color && b.reachedBy.some((line) => line.every((san, i) => sans[i] === san)),
    );
    if (!entered.length) continue;

    const mine = replay(sans)
      .filter((m) => m.color === color[0])
      .map((m) => ({ ...m, pos: positionId(m.before) }));
    const firstKnown = (b) => {
      const i = mine.findIndex((m) => b.positions.has(m.pos));
      return i < 0 ? Infinity : i;
    };
    const book = entered.reduce((best, b) => (firstKnown(b) < firstKnown(best) ? b : best));

    const known = mine.filter((m) => book.positions.has(m.pos));
    const wrong = known.find((m) => m.san !== book.positions.get(m.pos).move);
    book.report.reached++;
    if (wrong) {
      book.report.divergences.push({
        game,
        position: book.positions.get(wrong.pos),
        moveNumber: Number(wrong.before.split(' ')[5]),
        played: wrong.san,
      });
    } else (known.length ? book.report.followed : book.report.uncovered).push(game);
  }
  return books.map((b) => b.report);
}

/** Divergences with the same position and the same move, most frequent first. */
export function groupDivergences(divergences) {
  const groups = new Map();
  for (const d of divergences) {
    const key = `${d.position.key}|${d.played}`;
    if (!groups.has(key)) groups.set(key, { ...d, games: [] });
    groups.get(key).games.push(d.game);
  }
  return [...groups.values()].sort((a, b) => b.games.length - a.games.length);
}
