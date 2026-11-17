import { h, mount, emptyState } from '../lib/dom.js';
import { formatNumber } from '../lib/format.js';

/**
 * Tournament results viewer. Each entry may have:
 *  - `sections`: bracket parts (e.g. Winners / Losers / Grand Final), each with round columns
 *  - `placements`: final standings
 * Either is optional, so partial data from a source still renders cleanly.
 * @param {{ container: HTMLElement, select: HTMLSelectElement }} els
 */
export function renderBrackets({ container, select }, brackets) {
  if (!brackets.length) {
    mount(container, emptyState('No brackets available yet.'));
    select.hidden = true;
    return;
  }

  mount(
    select,
    brackets.map((b) => h('option', { value: b.id }, b.event)),
  );
  select.addEventListener('change', () => draw(select.value));

  function draw(id) {
    const b = brackets.find((x) => x.id === id) ?? brackets[0];
    const facts = [
      b.tier,
      b.location,
      b.dateLabel,
      b.entrants && `${formatNumber(b.entrants)} entrants`,
    ]
      .filter(Boolean)
      .join(' · ');

    mount(
      container,
      h(
        'div',
        { class: 'card bracket-card' },
        h(
          'div',
          { class: 'bracket-head' },
          b.champion &&
            h(
              'p',
              { class: 'champion' },
              h('span', { class: 'muted small' }, 'Champion'),
              h('strong', {}, b.champion),
            ),
          h(
            'div',
            {},
            h('p', { class: 'muted small' }, facts),
            b.source &&
              h(
                'p',
                { class: 'small' },
                'Source: ',
                h('a', { href: b.source.url, class: 'text-link' }, `${b.source.name} ↗`),
              ),
          ),
        ),
        b.sections?.map(sectionView),
        b.placements?.length > 0 && placementsView(b.placements),
      ),
    );
  }

  draw(brackets[0].id);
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

function placementsView(placements) {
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
            h('strong', {}, p.team ? `${p.team} | ${p.player}` : p.player),
            p.characters?.length > 0 &&
              h('span', { class: 'muted small' }, p.characters.join(', ')),
          ),
        ),
      ),
    ),
  );
}
