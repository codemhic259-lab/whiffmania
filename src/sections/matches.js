import { h, mount, emptyState } from '../lib/dom.js';
import { formatDate } from '../lib/format.js';
import { gameData, gameTag } from './game-tag.js';
import { playerName } from './player-link.js';

/**
 * Match results as "versus screen" cards: two sides split by a diagonal, a VS badge,
 * big scores, the winner marked in the game's colour (and labelled, never colour-alone).
 * @param {{ limit?: number, games?: Array, players?: object }} [options]
 */
export function renderMatches(container, matches, { limit, games = [], players } = {}) {
  const shown = matches.slice(0, limit ?? Infinity);
  if (!shown.length) {
    mount(container, emptyState('No results yet.'));
    return;
  }
  mount(
    container,
    h(
      'div',
      { class: 'match-grid' },
      shown.map((m) => matchCard(m, games, players)),
    ),
  );
}

function side(p, won, players, position) {
  const detail = [p.team, p.characters?.join(', ')].filter(Boolean).join(' · ');
  return h(
    'div',
    { class: ['vs-side', `vs-${position}`, won && 'is-winner'] },
    h('span', { class: 'vs-score', 'aria-label': `${p.score} games` }, p.score),
    h('strong', { class: 'vs-name' }, playerName(p.name, players)),
    detail && h('span', { class: 'vs-detail' }, detail),
    won && h('span', { class: 'vs-win' }, 'Winner'),
  );
}

function matchCard(m, games, players) {
  const p1Won = m.p1.score > m.p2.score;
  const winner = p1Won ? m.p1.name : m.p2.name;
  return h(
    'article',
    {
      class: ['card', 'match-card'],
      dataset: gameData(m),
      id: m.id,
      'aria-label': `${m.event}, ${m.round}: ${m.p1.name} versus ${m.p2.name}, ${winner} wins`,
    },
    h(
      'header',
      { class: 'match-head' },
      h('div', { class: 'card-tags' }, gameTag(m, games), h('span', { class: 'tag' }, m.event)),
      h('span', { class: 'muted small' }, m.round),
    ),
    h(
      'div',
      { class: 'vs' },
      side(m.p1, p1Won, players, 'left'),
      h('span', { class: 'vs-badge', 'aria-hidden': 'true' }, 'VS'),
      side(m.p2, !p1Won, players, 'right'),
    ),
    h(
      'footer',
      { class: 'match-foot muted small' },
      h('time', { datetime: m.playedOn }, formatDate(m.playedOn)),
      m.source && h('a', { href: m.source, class: 'text-link' }, 'Source ↗'),
    ),
  );
}
