// Finds mistakes in lost rapid games and writes them to content/mistakes.json.
// Run it with `npm run mine`. That fetches the engine first, without adding it
// to the project: the app and the deploy never see it.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { createInterface } from 'node:readline';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Chess, DEFAULT_POSITION } from 'chess.js';
import { PLAYER, readSans, replay } from '../src/games.js';
import { readMistakes } from '../src/mistakes.js';
import { positionId, readRepertoire } from '../src/schema.js';

const LIMIT = 40; // positions to keep, newest games first
const MIN_DROP = 20; // percentage points of winning chances the move threw away
const MIN_GAP = 15; // how far the best move must beat the second best: the drill accepts one answer
const SCAN_NODES = 20_000; // quick look at every move
const CHECK_NODES = 300_000; // careful look at the suspects
const WORKERS = Math.max(1, availableParallelism() - 2);

const root = new URL('../', import.meta.url);

/** Winning chances in percent, by the formula Lichess uses. */
const chances = ({ cp, mate }) =>
  mate !== undefined ? (mate > 0 ? 100 : 0) : 100 / (1 + Math.exp(-0.00368208 * cp));

function startEngine() {
  const path = createRequire(import.meta.url)('stockfish/scripts/findEngine.js')('lite-single');
  const child = spawn(process.execPath, [path], { stdio: ['pipe', 'pipe', 'inherit'] });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  const send = (text) => child.stdin.write(`${text}\n`);

  /** The best `count` moves for the side to move: [{ cp | mate, pv }], best first. */
  async function analyse(fen, nodes, { count = 1, only } = {}) {
    send('ucinewgame'); // forget the last position, so every run gives the same answer
    send(`setoption name MultiPV value ${count}`);
    send(`position fen ${fen}`);
    send(`go nodes ${nodes}${only ? ` searchmoves ${only}` : ''}`);
    const found = [];
    for (;;) {
      const { value, done } = await lines.next();
      if (done) throw new Error('the engine stopped');
      if (value.startsWith('bestmove')) return found;
      const m = value.match(/ multipv (\d+) score (cp|mate) (-?\d+) (?!lowerbound|upperbound).*? pv (.+)/);
      if (m) found[m[1] - 1] = { [m[2]]: Number(m[3]), pv: m[4].trim().split(' ') };
    }
  }
  return { analyse, stop: () => child.kill() };
}

/** Engine moves (e2e4) as notation (e4). */
function toSans(fen, pv) {
  const chess = new Chess(fen);
  return pv.map((uci) => chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san);
}

function explain(fen, move, best, played) {
  const line = toSans(fen, best.pv.slice(0, 3)).join(' ');
  const answer = toSans(fen, played.pv.slice(0, 2))[1];
  const cost =
    played.mate < 0
      ? `You played ${move.san}, which allows ${answer}${played.mate < -1 ? ` and mate in ${-played.mate}` : ''}.`
      : `You played ${move.san}${answer ? `, and ${answer} is the strong reply` : ''}. Winning chances: ${Math.round(chances(best))}% to ${Math.round(chances(played))}%.`;
  return `${cost} ${best.mate > 0 ? `You had mate in ${best.mate}: ${line}.` : `Best was ${line}.`}`;
}

/** Every clear mistake the player made in one game. */
async function mine(game, engine, known) {
  const me = game.white.username.toLowerCase() === PLAYER ? 'w' : 'b';
  const moves = replay(readSans(game.pgn));
  const scan = async (fen) => chances((await engine.analyse(fen, SCAN_NODES))[0]);
  const found = [];
  for (const [i, move] of moves.entries()) {
    if (i === 0 || move.color !== me || known.has(positionId(move.before))) continue;
    if (new Chess(move.after).isGameOver()) continue;
    const before = await scan(move.before);
    if (before < MIN_DROP) continue; // already lost
    if (before - (100 - (await scan(move.after))) < MIN_DROP * 0.75) continue;

    const [best, second] = await engine.analyse(move.before, CHECK_NODES, { count: 2 });
    if (!second || chances(best) - chances(second) < MIN_GAP) continue;
    const [played] = await engine.analyse(move.before, CHECK_NODES, { only: move.lan });
    if (chances(best) - chances(played) < MIN_DROP) continue;
    found.push({
      fen: move.before,
      play: toSans(move.before, best.pv.slice(0, 1))[0],
      played: move.san,
      why: explain(move.before, move, best, played),
      before: { fen: moves[i - 1].before, move: moves[i - 1].san },
      moveNumber: Number(move.before.split(' ')[5]),
      gameMoves: Math.ceil(moves.length / 2),
      date: new Date(game.end_time * 1000).toISOString().slice(0, 10),
      game: game.url,
    });
  }
  return found;
}

async function get(url) {
  const response = await fetch(url, { headers: { 'User-Agent': 'opening-trainer-script' } });
  if (!response.ok) throw new Error(`Chess.com answered ${response.status} for ${url}`);
  return response.json();
}

/** Lost rapid games, newest first. */
async function lostGames() {
  const { archives } = await get(`https://api.chess.com/pub/player/${PLAYER}/games/archives`);
  const games = [];
  for (const url of archives) games.push(...(await get(url)).games);
  return games
    .filter((g) => g.rules === 'chess' && g.initial_setup === DEFAULT_POSITION && g.time_class === 'rapid')
    .filter((g) => (g.white.username.toLowerCase() === PLAYER ? g.black : g.white).result === 'win')
    .sort((a, b) => b.end_time - a.end_time);
}

// Positions the repertoire already teaches stay out, so the two never disagree.
const dir = new URL('content/repertoire/', root);
const known = new Set(
  readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) => readRepertoire(JSON.parse(readFileSync(new URL(f, dir), 'utf8'))).positions.map((p) => p.pos)),
);

const games = await lostGames();
console.log(`${games.length} lost rapid games. Looking for ${LIMIT} mistakes with ${WORKERS} engines.`);

const results = [];
let next = 0;
let count = 0;
await Promise.all(
  Array.from({ length: WORKERS }, async () => {
    const engine = startEngine();
    // Games are handed out in order, so everything before `next` gets finished.
    while (next < games.length && count < LIMIT) {
      const i = next++;
      results[i] = await mine(games[i], engine, known);
      count += results[i].length;
      console.log(`game ${i + 1}: ${results[i].length} (${count} so far)`);
    }
    engine.stop();
  }),
);

const seen = new Set();
const mistakes = results
  .flat()
  .filter((m) => !seen.has(positionId(m.fen)) && seen.add(positionId(m.fen)))
  .slice(0, LIMIT);
readMistakes(mistakes); // throws rather than write a file the app cannot read
writeFileSync(new URL('content/mistakes.json', root), `${JSON.stringify(mistakes, null, 2)}\n`);
console.log(`Wrote ${mistakes.length} mistakes to content/mistakes.json.`);
