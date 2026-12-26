import './style.css';
import { createBoard } from './board.js';
import { drill } from './drill.js';
import { positions } from './repertoire.js';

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

function showProgress({ line, index, total }) {
  $('line').textContent = line;
  $('count').textContent = `Move ${index} of ${total}`;
  $('progress').style.transform = `scaleX(${index / total})`;
}

for (;;) {
  for (const position of positions) {
    showProgress(position);
    await drill(ui, position);
  }
}
