import './style.css';
import { createBoard } from './board.js';
import { drill } from './drill.js';
import { mistakes, positions, repertoires } from './repertoire.js';
import { initGoal } from './goal.js';
import { initReport } from './report.js';
import { loadCards, saveCards } from './progress.js';
import { initTheme } from './theme.js';
import { nextDue, pickSession, review, today } from './srs.js';
import { currentStreak, extendStreak, loadStreak, saveStreak } from './streak.js';

const $ = (id) => document.getElementById(id);

// Safari ignores user-scalable=no, so pinch zoom is stopped here.
for (const type of ['gesturestart', 'gesturechange']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}

initTheme(document.querySelectorAll('[data-pick]'));

const ui = {
  board: createBoard($('board')),
  frame: $('frame'),
  status: $('status'),
  explanation: $('explanation'),
};

function showProgress({ line, index, total }, done) {
  $('line').textContent = line;
  $('count').textContent = `Move ${index} of ${total}`;
  $('progress').style.transform = `scaleX(${done})`;
}

const all = [...positions, ...mistakes];
const cards = loadCards();
let saved = true;
let streak = loadStreak();

const dueAfterPractice = () => (streak ? nextDue(all, cards, streak.last + 1) : 0);

function showStreak() {
  $('streak').textContent = plural(currentStreak(streak, dueAfterPractice(), today()), 'day');
}

async function runSession(session) {
  $('summary').hidden = true;
  $('frame').hidden = false;
  const missed = [];
  for (const [i, position] of session.entries()) {
    showProgress(position, (i + 1) / session.length);
    $('session').textContent = `${i + 1} of ${session.length}`;
    await drill(ui, position, (correct) => {
      streak = extendStreak(streak, dueAfterPractice(), today()); // before the cards change
      saveStreak(streak);
      showStreak();
      cards[position.key] = review(cards[position.key], correct, today());
      saved = saveCards(cards);
      if (!correct) missed.push(position);
    });
  }
  return missed;
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function nextText(days) {
  if (days === null) return 'No positions loaded';
  if (days === 0) return 'More due today';
  return `Next review in ${plural(days, 'day')}`;
}

/** Ends a session. `session` is empty when there was nothing to drill. */
function showSummary(session, missed) {
  const days = nextDue(all, cards, today());
  $('frame').hidden = true;
  $('report').hidden = true;
  $('summary').hidden = false;

  $('line').textContent = session.length ? 'Session complete' : '';
  $('count').textContent = '';
  $('session').textContent = '';
  $('progress').style.transform = 'scaleX(0)';
  $('status').className = '';
  $('status').textContent = '';
  $('explanation').textContent = '';

  $('score').textContent = session.length
    ? `${session.length - missed.length} of ${session.length} correct`
    : days === 0
      ? `${pickSession(all, cards, today()).length} to drill`
      : 'Nothing due';
  $('outcome').textContent = missed.length
    ? `${missed.length} missed · back in the next session`
    : nextText(days);
  $('missed').replaceChildren(
    ...missed.map((p) => {
      const li = document.createElement('li');
      const san = document.createElement('span');
      san.className = 'san';
      san.textContent = p.move;
      li.append(`${p.line}, move ${p.index}`, san);
      return li;
    }),
  );
  showPlans(session);
  $('recap').scrollTop = 0;
  showButtons();
}

/** Offer only what has something due. */
function showButtons() {
  $('again').hidden = nextDue(positions, cards, today()) !== 0;
  $('mistakes').hidden = nextDue(mistakes, cards, today()) !== 0;
}

/** The written plan of every opening that was in the session. */
function showPlans(session) {
  const drilled = repertoires.filter((r) => r.plan && r.positions.some((p) => session.includes(p)));
  $('plans').replaceChildren(
    saved ? '' : 'This browser is not saving progress. It will be lost when the page closes.',
    ...drilled.flatMap((r) => {
      const title = document.createElement('p');
      title.className = 'label';
      title.textContent = `Plan · ${r.name}`;
      const text = document.createElement('p');
      text.textContent = r.plan;
      return [title, text];
    }),
  );
}

async function play(session) {
  showSummary(session, session.length ? await runSession(session) : []);
}

const due = (list) => pickSession(list, cards, today());

/** Openings first. Once they are done for the day, mistakes from my games. */
function start() {
  const openings = due(positions);
  play(openings.length ? openings : due(mistakes));
}

$('again').addEventListener('click', start);
$('mistakes').addEventListener('click', () => play(due(mistakes)));

// A page left open overnight should offer what has become due.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  showStreak();
  if (!$('summary').hidden) showButtons();
});

initReport({ repertoires, cards, onDrop: () => (saved = saveCards(cards)), onBack: () => showSummary([], []) });

showStreak();
initGoal(repertoires, { label: $('goal-label'), value: $('goal') });
start();
