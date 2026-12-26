import { INTERVALS } from './srs.js';

const KEY = 'trainer.progress.v1';

const isCard = (c) => Number.isInteger(c?.box) && c.box >= 1 && c.box <= INTERVALS.length && Number.isInteger(c.due);

/** { [position key]: { box, due, game? } }, see srs.js */
export function loadCards() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
    return Object.fromEntries(Object.entries(saved).filter(([, card]) => isCard(card)));
  } catch {
    return {};
  }
}

/** Returns false if the browser refused to store it. */
export function saveCards(cards) {
  try {
    localStorage.setItem(KEY, JSON.stringify(cards));
    return true;
  } catch {
    return false;
  }
}
