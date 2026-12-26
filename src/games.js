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
function readSans(pgn) {
  return pgn
    .slice(pgn.indexOf('\n\n'))
    .replace(/\{[^}]*\}/g, ' ')
    .split(/\s+/)
    .filter((token) => token && !/^(\d+\.+|1-0|0-1|1\/2-1\/2|\*)$/.test(token));
}

function replay(sans) {
  const chess = new Chess();
  return sans.map((san) => chess.move(san));
}

/**
 * For each repertoire, sort the player's games that entered it into:
 *   divergences  the player left book: { game, position, moveNumber, played }
 *   followed     every known position was answered with the prepared move
 *   uncovered    no position of the game is in the repertoire
 * Positions are matched by board, so a transposition back into book counts.
 */
export function compareGames(games, repertoires, player = PLAYER) {
  const mine = games
    .filter((g) => g.rules === 'chess' && g.initial_setup === DEFAULT_POSITION)
    .map((g) => ({ game: g, color: ['white', 'black'].find((c) => g[c].username.toLowerCase() === player) }))
    .filter((g) => g.color)
    .map((g) => ({ ...g, sans: readSans(g.game.pgn) }));

  return repertoires.map(({ name, color, reachedBy, positions }) => {
    const book = new Map(positions.map((p) => [p.pos, p]));
    const report = { name, reached: 0, divergences: [], followed: [], uncovered: [] };

    for (const { game, sans, color: played } of mine) {
      if (played !== color) continue;
      if (!reachedBy.some((line) => line.every((san, i) => sans[i] === san))) continue;
      report.reached++;

      const known = replay(sans).filter((m) => m.color === color[0] && book.has(positionId(m.before)));
      const wrong = known.find((m) => m.san !== book.get(positionId(m.before)).move);
      if (wrong) {
        report.divergences.push({
          game,
          position: book.get(positionId(wrong.before)),
          moveNumber: Number(wrong.before.split(' ')[5]),
          played: wrong.san,
        });
      } else (known.length ? report.followed : report.uncovered).push(game);
    }
    return report;
  });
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
