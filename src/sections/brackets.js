import { h, mount, emptyState } from '../lib/dom.js';
import { formatNumber } from '../lib/format.js';
import { gameData, gameTag } from './game-tag.js';
import { playerName } from './player-link.js';

/**
 * Tournament results viewer. Each entry may have:
 *  - `sections`: bracket parts (e.g. Winners / Losers / Grand Final), each with round columns
 *  - `placements`: final standings
 * Either is optional, so partial data from a source still renders cleanly.
 *
 * All brackets (newest first, or the first `limit`) are rendered into the page so every
 * result is in the HTML for search and answer engines. An optional event picker
 * ([data-bracket-select] in `root`) jumps to a bracket; each card has a linkable #id.
 * @param {{ limit?: number, root?: ParentNode }} [options]
 */
export function renderBrackets(
  container,
  brackets,
  { limit, root = document, games = [], players } = {},
) {
  const select = root.querySelector('[data-bracket-select]');
  if (!brackets.length) {
    mount(container, emptyState('No brackets available yet.'));
    if (select) select.hidden = true;
    return;
  }

  mount(
    container,
    brackets.slice(0, limit ?? Infinity).map((b) => bracketCard(b, games, players)),
  );
  if (!select) return;

  mount(
    select,
    brackets.map((b) => h('option', { value: b.id }, b.event)),
  );
  wireBracketJump(select, container);
}

/**
 * "Jump to" menu: scroll to the chosen bracket and keep the URL hash in sync. Works on the
 * prerendered HTML too, so the brackets themselves never need re-rendering in the browser.
 */
// Tracked in memory, not as an attribute: the build runs this code too, and an attribute
// saved into the prerendered HTML would stop the browser from attaching the listener.
const wired = new WeakSet();

export function wireBracketJump(select, container) {
  if (!select || wired.has(select)) return;
  wired.add(select);
  const fromHash = [...select.options].find((o) => `#${o.value}` === window.location.hash);
  if (fromHash) select.value = fromHash.value;
  select.addEventListener('change', () => {
    const target = container?.querySelector(`#${CSS.escape(select.value)}`);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.replaceState(null, '', `#${select.value}`);
  });
}

function bracketCard(b, games, players) {
  const facts = [
    b.tier,
    b.location,
    b.dateLabel,
    b.entrants && `${formatNumber(b.entrants)} entrants`,
  ]
    .filter(Boolean)
    .join(' · ');

  return h(
    'article',
    { class: 'card bracket-card', id: b.id, dataset: gameData(b) },
    h(
      'header',
      { class: 'bracket-head' },
      h(
        'div',
        {},
        gameTag(b, games),
        h('h2', { class: 'bracket-title' }, b.event),
        h('p', { class: 'muted small' }, facts),
        b.source &&
          h(
            'p',
            { class: 'small' },
            'Source: ',
            h('a', { href: b.source.url, class: 'text-link' }, `${b.source.name} ↗`),
          ),
      ),
      b.champion &&
        h(
          'p',
          { class: 'champion' },
          h('span', { class: 'champion-label' }, 'Champion'),
          h('strong', {}, playerName(b.champion, players)),
        ),
      b.inProgress &&
        h(
          'p',
          { class: 'champion' },
          h('span', { class: 'champion-label' }, 'In progress'),
          h('strong', {}, 'Latest sets'),
        ),
    ),
    b.inProgress && b.recent?.length > 0 && sectionView(latestSection(b.recent)),
    b.sections?.map(sectionView),
    b.placements?.length > 0 && placementsView(b.placements, players),
  );
}

/** An event still being played: its latest finished sets, grouped by round, newest first. */
function latestSection(recent) {
  const rounds = new Map();
  for (const set of recent) {
    if (!rounds.has(set.round)) rounds.set(set.round, []);
    rounds.get(set.round).push(set);
  }
  return {
    name: 'Latest results',
    rounds: [...rounds].map(([name, sets]) => ({ name, sets })),
  };
}

function sectionView(section) {
  return h(
    'section',
    { class: 'bracket-section', 'aria-label': section.name },
    h('h3', { class: 'bracket-section-title' }, section.name),
    h(
      'div',
      { class: 'bracket', role: 'list', tabindex: '0', 'aria-label': `${section.name} rounds` },
      section.rounds.map((round) =>
        h(
          'div',
          { class: 'bracket-round', role: 'listitem', 'aria-label': round.name },
          h('h4', { class: 'bracket-round-title' }, round.name),
          h('div', { class: 'bracket-sets' }, round.sets.map(setCard)),
        ),
      ),
    ),
  );
}

function setCard(set) {
  const p1Won = set.s1 > set.s2;
  const line = (name, score, won) =>
    h(
      'div',
      { class: ['set-line', won && 'is-winner'] },
      h('span', {}, name),
      h('strong', {}, score),
    );
  return h('div', { class: 'set' }, line(set.p1, set.s1, p1Won), line(set.p2, set.s2, !p1Won));
}

function placementsView(placements, players) {
  return h(
    'section',
    { class: 'bracket-section', 'aria-label': 'Final standings' },
    h('h3', { class: 'bracket-section-title' }, 'Final standings'),
    h(
      'ol',
      { class: 'placements' },
      placements.map((p) =>
        h(
          'li',
          { class: ['placement', `place-${p.place}`] },
          h('span', { class: 'placement-rank' }, p.place),
          h(
            'span',
            { class: 'player-info' },
            h(
              'strong',
              {},
              playerName(p.player, players),
              p.team && h('span', { class: 'placement-team' }, ` ${p.team}`),
            ),
            p.characters?.length > 0 &&
              h('span', { class: 'muted small' }, p.characters.join(', ')),
          ),
        ),
      ),
    ),
  );
}
