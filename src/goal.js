// The win rate from real games that content/goal.json names, and its target.

import goal from '../content/goal.json';
import { countWins, fetchGames, fetchMonths } from './games.js';

const KEY = 'trainer.goal.v1';

/** { months: { 'YYYY/MM': { won, played } } } */
function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY))?.months ?? {};
  } catch {
    return {};
  }
}

function save(months) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ months }));
  } catch {
    // Counted again next time.
  }
}

/** Shows the last known rate at once, then brings it up to date. */
export async function initGoal(repertoires, { label, value }) {
  const books = repertoires.filter((r) => goal.repertoires.includes(r.id));
  const months = load();

  function show() {
    const sum = (key) => Object.values(months).reduce((n, m) => n + m[key], 0);
    const rate = sum('played') ? `${Math.round((100 * sum('won')) / sum('played'))}%` : '–';
    value.textContent = `${rate} → ${goal.target}%`;
  }

  label.textContent = goal.label;
  show();
  try {
    // The newest counted month may have gained games since. Older ones are final.
    const newest = Object.keys(months).sort().at(-1) ?? '';
    for (const month of await fetchMonths()) {
      if (month < newest) continue;
      const games = await fetchGames(...month.split('/').map(Number));
      months[month] = countWins(games, books, goal.timeClass);
      save(months); // oldest first, so a broken connection resumes here
    }
    show();
  } catch (error) {
    console.error(error); // the last known rate stays
  }
}
