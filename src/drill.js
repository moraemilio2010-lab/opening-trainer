import { Chess } from 'chess.js';
import { buzz } from './haptics.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Long enough to read the text. A tap anywhere skips ahead. */
function hold(text, extra) {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      removeEventListener('pointerdown', done);
      resolve();
    };
    const timer = setTimeout(done, Math.max(1800, text.length * 55) + extra);
    addEventListener('pointerdown', done);
  });
}

function flash(el, name) {
  el.classList.remove('correct', 'wrong');
  void el.offsetWidth; // restart the animation
  el.classList.add(name);
}

/**
 * Drill one position:
 *   { fen, orientation, move (SAN), explanation, lead?: { fen, lastMove } }
 * `lead` is the position before the opponent's move, so that move is seen.
 * `onAnswer(correct)` runs as soon as the move is made.
 */
export async function drill({ board, frame, status, explanation }, position, onAnswer) {
  const { fen, orientation, move, lead } = position;
  const expected = new Chess(fen).move(move);

  status.className = '';
  status.textContent = `${expected.color === 'w' ? 'White' : 'Black'} to move`;
  explanation.textContent = '';
  frame.classList.remove('correct', 'wrong');

  if (lead) {
    // Within a line the opponent just replies. Anything else slides in.
    if (lead.fen === board.fen()) await wait(150);
    else {
      board.show(lead.fen, { orientation, slide: true });
      await wait(450);
    }
  }
  board.show(fen, { orientation, lastMove: lead?.lastMove, slide: !lead });

  const played = await board.ask(fen);
  // Only from/to are compared: a promotion takes the repertoire's piece.
  const correct = played.from === expected.from && played.to === expected.to;
  onAnswer?.(correct);

  const answer = [expected.from, expected.to];
  status.classList.add(correct ? 'correct' : 'wrong');
  const san = document.createElement('span');
  san.className = 'san';
  san.textContent = expected.san;
  status.replaceChildren(correct ? 'Correct · ' : 'Wrong · correct is ', san);
  explanation.textContent = position.explanation;
  flash(frame, correct ? 'correct' : 'wrong');
  buzz(correct);

  if (!correct) {
    await wait(250);
    board.show(fen, { orientation });
    await wait(350);
  }
  board.show(expected.after, { orientation, lastMove: answer, answer: correct ? [] : answer });
  await hold(position.explanation, correct ? 0 : 1200);
  return correct;
}
