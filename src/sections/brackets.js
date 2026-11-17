import { h, mount, emptyState } from '../lib/dom.js';

/**
 * Single-elimination bracket rendered as round columns.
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
    const bracket = brackets.find((b) => b.id === id) ?? brackets[0];
    const champion = finalWinner(bracket);

    mount(
      container,
      h(
        'div',
        { class: 'card bracket-card' },
        champion &&
          h(
            'p',
            { class: 'champion' },
            h('span', { class: 'muted small' }, 'Champion'),
            h('strong', {}, champion),
          ),
        h(
          'div',
          {
            class: 'bracket',
            role: 'list',
            'aria-label': `${bracket.event} bracket`,
            tabindex: '0',
          },
          bracket.rounds.map((round) =>
            h(
              'section',
              { class: 'bracket-round', role: 'listitem', 'aria-label': round.name },
              h('h3', { class: 'bracket-round-title' }, round.name),
              h('div', { class: 'bracket-sets' }, round.sets.map(setCard)),
            ),
          ),
        ),
      ),
    );
  }

  draw(brackets[0].id);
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

function finalWinner(bracket) {
  const finalSet = bracket.rounds.at(-1)?.sets?.[0];
  if (!finalSet) return null;
  return finalSet.s1 > finalSet.s2 ? finalSet.p1 : finalSet.p2;
}
