import { Chessground } from 'chessground';
import { Chess } from 'chess.js';
import 'chessground/assets/chessground.base.css';
import 'chessground/assets/chessground.cburnett.css';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const colorOf = (chess) => (chess.turn() === 'w' ? 'white' : 'black');

// King-to-rook drops count as castling too.
const ROOK_SQUARE = { g1: 'h1', c1: 'a1', g8: 'h8', c8: 'a8' };

function legalMoves(chess) {
  const dests = new Map();
  const castles = new Map();
  const add = (from, to) => dests.set(from, [...(dests.get(from) ?? []), to]);
  for (const m of chess.moves({ verbose: true })) {
    add(m.from, m.to);
    if (m.isKingsideCastle() || m.isQueensideCastle()) {
      add(m.from, ROOK_SQUARE[m.to]);
      castles.set(m.from + ROOK_SQUARE[m.to], m.to);
    }
  }
  return { dests, castles };
}

export function createBoard(el) {
  const ground = Chessground(el, {
    coordinates: false,
    premovable: { enabled: false },
    drawable: { enabled: false },
    draggable: { showGhost: true },
    movable: { free: false },
  });

  let shown;

  /** Show a position. The board does not accept moves until `ask`. */
  function show(fen, { orientation, lastMove, answer, slide } = {}) {
    const chess = new Chess(fen, { skipValidation: true });
    ground.cancelMove();
    ground.set({
      fen,
      ...(orientation && { orientation }),
      turnColor: colorOf(chess),
      animation: { enabled: !slide && !reducedMotion.matches, duration: 150 },
      highlight: { custom: new Map((answer ?? []).map((sq) => [sq, 'answer'])) },
      movable: { color: undefined, dests: new Map() },
    });
    ground.set({ lastMove }); // separate: set() ignores an undefined lastMove alongside a fen
    // The first position is simply there.
    if (slide && shown && !reducedMotion.matches) {
      const animation = el.querySelector('cg-container').animate(
        [{ transform: 'translateX(100%)' }, { transform: 'none' }],
        { duration: 220, easing: 'ease-out' },
      );
      // Chessground may have measured the board on the way in. Taps need its final place.
      animation.onfinish = () => ground.state.dom.bounds.clear();
    }
    shown = fen;
  }

  /** Accept one legal move by drag or tap, and resolve with { from, to }. */
  function ask(fen) {
    const chess = new Chess(fen);
    const { dests, castles } = legalMoves(chess);
    return new Promise((resolve) => {
      ground.set({
        movable: {
          color: colorOf(chess),
          dests,
          events: {
            after: (from, to) => {
              ground.set({ movable: { color: undefined, dests: new Map() } });
              resolve({ from, to: castles.get(from + to) ?? to });
            },
          },
        },
      });
    });
  }

  return { show, ask, fen: () => shown };
}
