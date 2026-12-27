import { test } from 'vitest';
import assert from 'node:assert/strict';
import { Chess, DEFAULT_POSITION } from 'chess.js';
import { compareGames, countWins, groupDivergences } from '../src/games.js';
import { readRepertoire } from '../src/schema.js';

// Mechanical test data built from arbitrary moves, not opening advice.
const after = (...sans) => {
  const chess = new Chess();
  sans.forEach((san) => chess.move(san));
  return chess.fen();
};
const repertoire = readRepertoire({
  id: 't', name: 'Test', color: 'black', reachedBy: [['a3'], ['b3']],
  nodes: [
    { fen: after('a3'), play: 'a6', why: 'x', replies: { b3: after('a3', 'a6', 'b3') } },
    { fen: after('a3', 'a6', 'b3'), play: 'b6', why: 'x', replies: {} },
  ],
});
const game = (moves, extra) => ({
  rules: 'chess', initial_setup: DEFAULT_POSITION, end_time: 1, url: moves,
  pgn: `[White "a"]\n[Black "PinguinChess123"]\n\n${moves}\n`,
  white: { username: 'a' }, black: { username: 'PinguinChess123' }, ...extra,
});
const compare = (...games) => compareGames(games, [repertoire])[0];

test('names the first move that left book', () => {
  const report = compare(
    game('1. a3 {[%clk 0:09:59.9]} 1... a6 {[%clk 0:09:58]} 2. b3 {[%clk 0:09:49]} 2... c6 {[%clk 0:09:4]} 1-0'),
    game('1. a3 1... h6 2. b3 2... c6 0-1'),
    game('1. a3 1... h6 1/2-1/2'),
  );
  assert.equal(report.reached, 3);
  assert.deepEqual(
    groupDivergences(report.divergences).map((g) => [g.games.length, g.moveNumber, g.played, g.position.move]),
    [[2, 1, 'h6', 'a6'], [1, 2, 'c6', 'b6']],
  );
});

test('separates games that followed prep from games prep does not cover', () => {
  const report = compare(
    game('1. a3 1... a6 2. h3 2... h6 *'),
    game('1. b3 1... h6 *'),
    game('1. b3 1... a6 2. a3 2... b6 *'), // transposes into book
  );
  assert.deepEqual([report.followed.length, report.uncovered.length, report.divergences.length], [2, 1, 0]);
});

test('ignores other openings, colours and variants', () => {
  const report = compare(
    game('1. e4 1... e5 *'),
    game('1. a3 1... h6 *', { white: { username: 'pinguinchess123' }, black: { username: 'b' } }),
    game('1. a3 1... h6 *', { rules: 'chess960' }),
  );
  assert.equal(report.reached, 0);
});

test('a game in two repertoires is judged once, by the one that knows it earliest', () => {
  const special = readRepertoire({
    id: 's', name: 'Special', color: 'black', reachedBy: [['b3']],
    nodes: [{ fen: after('b3'), play: 'h5', why: 'x', replies: {} }],
  });
  const games = [game('1. b3 1... a6 2. a3 2... b6 *'), game('1. b3 1... h5 *'), game('1. a3 1... a6 *')];
  for (const order of [[repertoire, special], [special, repertoire]]) {
    const reports = compareGames(games, order);
    const of = (name) => reports.find((r) => r.name === name);
    assert.deepEqual([of('Test').reached, of('Test').followed.length], [1, 1]);
    assert.deepEqual([of('Special').reached, of('Special').followed.length], [2, 1]);
    assert.equal(of('Special').divergences[0].played, 'a6');
  }
});

test('win rate counts games of one speed that entered the opening', () => {
  const played = (moves, result, time_class = 'rapid') =>
    game(moves, { time_class, black: { username: 'PinguinChess123', result } });
  const games = [
    played('1. a3 1... h6 0-1', 'win'),
    played('1. b3 1... a6 1/2-1/2', 'agreed'),
    played('1. a3 1... a6 1-0', 'resigned'),
    played('1. a3 1... a6 0-1', 'win', 'blitz'),
    played('1. e4 1... e5 0-1', 'win'),
  ];
  assert.deepEqual(countWins(games, [repertoire], 'rapid'), { won: 1, played: 3 });
});
