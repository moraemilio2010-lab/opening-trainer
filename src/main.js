import './style.css';
import { createBoard } from './board.js';
import { drill } from './drill.js';

const $ = (id) => document.getElementById(id);

// Safari ignores user-scalable=no, so pinch zoom is stopped here.
for (const type of ['gesturestart', 'gesturechange']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}

const ui = {
  board: createBoard($('board')),
  frame: $('frame'),
  status: $('status'),
  explanation: $('explanation'),
};

// Stage 1: one hard-coded position. It is a placeholder, not repertoire content.
const position = {
  fen: '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1',
  orientation: 'white',
  move: 'e4',
  explanation: 'Placeholder text. A real explanation comes from your repertoire file.',
};

for (;;) await drill(ui, position);
