// Days practised in a row. The two functions on top are pure.

const KEY = 'trainer.streak.v1';

/**
 * Days in the streak as of `day`. `dueIn` is how many days after the day that
 * followed the last practice something became due: days with nothing to drill
 * do not break the streak.
 */
export function currentStreak(streak, dueIn, day) {
  return streak && day <= streak.last + 1 + (dueIn ?? 0) ? streak.days : 0;
}

/** The streak after an answer on `day`. Only the first answer of a day counts. */
export function extendStreak(streak, dueIn, day) {
  if (streak?.last === day) return streak;
  return { days: currentStreak(streak, dueIn, day) + 1, last: day };
}

export function loadStreak() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    return Number.isInteger(s?.days) && Number.isInteger(s?.last) ? s : null;
  } catch {
    return null;
  }
}

export function saveStreak(streak) {
  try {
    localStorage.setItem(KEY, JSON.stringify(streak));
  } catch {
    // The card already says that this browser is not saving.
  }
}
