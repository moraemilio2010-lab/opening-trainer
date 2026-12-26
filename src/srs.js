// Leitner scheduling. Pure functions: storage lives in progress.js.

export const INTERVALS = [0, 1, 3, 7, 21]; // days, for boxes 1 to 5
export const SESSION_MAX = 15;

/**
 * Local calendar day as a number. Days turn over at 4am, so a session just
 * after midnight belongs to the evening before, and "1 day" is due the next
 * evening even if that is less than 24 hours later.
 */
export function today(now = new Date()) {
  const d = new Date(now);
  d.setHours(d.getHours() - 4);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
}

/** The card after an answer. A new position counts as box 1. */
export function review(card, correct, day) {
  const box = correct ? Math.min((card?.box ?? 1) + 1, INTERVALS.length) : 1;
  return { ...card, box, due: day + INTERVALS[box - 1] };
}

/**
 * The card after leaving book in a game that ended at `gameTime`: box 1. The
 * card remembers the newest such game, so checking the same games again does
 * not undo later practice. Returns null if this game was already counted.
 */
export function lapse(card, gameTime, day) {
  if (card?.game >= gameTime) return null;
  return { ...review(card, false, day), game: gameTime };
}

/**
 * Up to SESSION_MAX due positions: seen ones first, lowest box and most overdue
 * leading, then new ones. The chosen set is played in repertoire order, so that
 * moves of one line follow each other.
 */
export function pickSession(positions, cards, day) {
  const seen = positions.filter((p) => cards[p.key]?.due <= day);
  const fresh = positions.filter((p) => !cards[p.key]);
  seen.sort((a, b) => cards[a.key].box - cards[b.key].box || cards[a.key].due - cards[b.key].due);
  const chosen = new Set([...seen, ...fresh].slice(0, SESSION_MAX));
  return positions.filter((p) => chosen.has(p));
}

/** Days until something is due: 0 if it is due now, null if there is nothing. */
export function nextDue(positions, cards, day) {
  if (!positions.length) return null;
  return Math.max(0, Math.min(...positions.map((p) => cards[p.key]?.due ?? day)) - day);
}
