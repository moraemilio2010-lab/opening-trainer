import { PLAYER, compareGames, fetchGames, groupDivergences } from './games.js';
import { review, shouldDrop, today } from './srs.js';

const $ = (id) => document.getElementById(id);

function el(tag, props, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const san = (text, kind) => el('span', { className: `san ${kind}` }, text);

function gameLink(game) {
  const opponent = game.white.username.toLowerCase() === PLAYER ? game.black : game.white;
  const day = new Date(game.end_time * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return el('a', { href: game.url, target: '_blank', rel: 'noopener' }, `${day} · ${opponent.username}`);
}

/** Newest first, whatever order Chess.com sent them in. */
const links = (games) => [...games].sort((a, b) => b.end_time - a.end_time).map(gameLink);

function render(report) {
  const { name, reached, divergences, followed, uncovered } = report;
  const out = [el('p', { className: 'label' }, `${name} · ${reached} played`)];
  for (const { games, moveNumber, played, position } of groupDivergences(divergences)) {
    out.push(
      el('p', {}, `${games.length} of ${reached} left book on move ${moveNumber} — played `, san(played, 'played'), ', prep says ', san(position.move, 'prep'), '.'),
      ...links(games),
    );
  }
  if (followed.length) out.push(el('p', {}, `${followed.length} followed prep as far as it goes.`), ...links(followed));
  if (uncovered.length) out.push(el('p', {}, `${uncovered.length} not judged: prep has no position from these games.`), ...links(uncovered));
  return out;
}

export function initReport({ repertoires, cards, onDrop, onBack }) {
  let month; // first day of the month on screen

  async function load() {
    $('headline').textContent = 'My games';
    $('scope').textContent = 'Fetching';
    $('findings').replaceChildren();
    $('earlier').disabled = true;
    const label = month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    try {
      const games = await fetchGames(month.getFullYear(), month.getMonth() + 1);
      const reports = compareGames(games, repertoires).filter((r) => r.reached);

      const dropped = new Set();
      for (const { game, position } of reports.flatMap((r) => r.divergences)) {
        if (!shouldDrop(cards[position.key], game.end_time * 1000)) continue;
        cards[position.key] = review(cards[position.key], false, today(), Date.now());
        dropped.add(position.key);
      }
      if (dropped.size) onDrop();

      const total = (pick) => reports.reduce((sum, r) => sum + pick(r), 0);
      const reached = total((r) => r.reached);
      $('headline').textContent = reached
        ? `${total((r) => r.followed.length)} of ${reached} followed prep`
        : 'No games in this opening';
      $('scope').textContent = dropped.size ? `${label} · ${dropped.size} back to box 1` : label;
      $('findings').replaceChildren(...reports.flatMap(render));
      $('findings').scrollTop = 0;
    } catch (error) {
      console.error(error);
      $('scope').textContent = `${label} · could not be loaded`;
      $('findings').replaceChildren(el('p', {}, 'Chess.com did not send usable games. Check the connection and try again.'));
    }
    $('earlier').disabled = false;
  }

  $('check').addEventListener('click', () => {
    const now = new Date();
    month = new Date(now.getFullYear(), now.getMonth(), 1);
    $('summary').hidden = true;
    $('report').hidden = false;
    $('line').textContent = 'My games';
    load();
  });
  $('earlier').addEventListener('click', () => {
    month = new Date(month.getFullYear(), month.getMonth() - 1, 1);
    load();
  });
  $('back').addEventListener('click', onBack);
}
