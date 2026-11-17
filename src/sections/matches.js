import { h, mount, avatar, emptyState } from '../lib/dom.js';
import { formatDate } from '../lib/format.js';

export function renderMatches(container, matches) {
  if (!matches.length) {
    mount(container, emptyState('No results yet.'));
    return;
  }
  mount(container, h('div', { class: 'match-grid' }, matches.map(matchCard)));
}

function side(p, won) {
  const detail = [p.team, p.characters?.join(', ')].filter(Boolean).join(' · ');
  return h(
    'div',
    { class: ['match-side', won && 'is-winner'] },
    avatar(p.name, 'sm'),
    h(
      'span',
      { class: 'player-info' },
      h('strong', {}, p.name),
      detail && h('span', { class: 'muted small' }, detail),
    ),
    h('span', { class: 'match-score', 'aria-label': `${p.score} games` }, p.score),
  );
}

function matchCard(m) {
  const p1Won = m.p1.score > m.p2.score;
  const winner = p1Won ? m.p1.name : m.p2.name;
  return h(
    'article',
    {
      class: ['card', 'match-card'],
      'aria-label': `${m.event}, ${m.round}: ${m.p1.name} versus ${m.p2.name}, ${winner} wins`,
    },
    h(
      'header',
      { class: 'match-head' },
      h('span', { class: 'tag' }, m.event),
      h('span', { class: 'muted small' }, m.round),
    ),
    side(m.p1, p1Won),
    side(m.p2, !p1Won),
    h(
      'footer',
      { class: 'match-foot muted small' },
      h('time', { datetime: m.playedOn }, formatDate(m.playedOn)),
      m.source && h('a', { href: m.source, class: 'text-link' }, 'Source ↗'),
    ),
  );
}
