import { h, mount, avatar, emptyState } from '../lib/dom.js';
import { formatDateTime, formatNumber } from '../lib/format.js';
import { playerName } from './player-link.js';
import { playerPortrait } from './players.js';

const COLS = 5;

/**
 * Points race table (cards on small screens via CSS). Any number of qualification
 * cutoffs is supported; movement (previousRank) and events are optional fields.
 * Bars use <progress> so no inline styles are needed (strict CSP friendly).
 * @param {HTMLElement} container
 * @param {{ cutoffs?: Array, standings: Array, source?: object, asOf?: string, note?: string }} data
 * @param {{ limit?: number, from?: number }} [options] `from` skips the first N rows
 */
export function renderRankings(container, data, { limit, from = 0, players } = {}) {
  const standings = data.standings.slice(from, limit ?? undefined);
  const cutoffs = [...(data.cutoffs ?? [])].sort((a, b) => a.rank - b.rank);
  const leaderPoints = data.standings[0]?.points || 1;

  if (!standings.length) {
    mount(container, emptyState('Standings will appear once the season starts.'));
    return;
  }

  const statusFor = (rank) => cutoffs.find((c) => rank <= c.rank)?.status ?? null;

  const body = [];
  standings.forEach((s, i) => {
    body.push(row(s, statusFor(s.rank), leaderPoints, players));
    const next = standings[i + 1];
    for (const c of cutoffs) {
      if (s.rank <= c.rank && next && next.rank > c.rank) {
        body.push(
          h(
            'tr',
            { class: 'cutoff-row' },
            h('td', { colspan: String(COLS) }, h('span', {}, c.label)),
          ),
        );
      }
    }
  });

  mount(
    container,
    h(
      'div',
      { class: 'card table-card' },
      h(
        'table',
        { class: 'rank-table' },
        h('caption', { class: 'visually-hidden' }, data.title ?? 'Points standings'),
        h(
          'thead',
          {},
          h(
            'tr',
            {},
            h('th', { scope: 'col' }, '#'),
            h('th', { scope: 'col' }, 'Player'),
            h('th', { scope: 'col' }, 'Team'),
            h('th', { scope: 'col', class: 'num' }, 'Points'),
            h('th', { scope: 'col' }, h('span', { class: 'visually-hidden' }, 'Status')),
          ),
        ),
        h('tbody', {}, body),
      ),
    ),
    data.source &&
      h(
        'p',
        { class: 'source-line' },
        'Standings as of ',
        h('time', { datetime: data.asOf }, formatDateTime(data.asOf)),
        ' · Source: ',
        h('a', { href: data.source.url, class: 'text-link' }, data.source.name),
        data.note ? ` · ${data.note}` : '',
      ),
  );
}

/** Top-3 podium: 2nd, 1st, 3rd so the leader sits in the middle. */
export function renderPodium(container, data, { players } = {}) {
  const [first, second, third] = data.standings;
  if (!first) {
    mount(container);
    return;
  }
  const step = (s, place) =>
    s &&
    h(
      'li',
      { class: ['podium-step', `podium-${place}`] },
      h(
        'div',
        { class: 'podium-player' },
        // A licensed photo when the player has one, otherwise the initials badge.
        (() => {
          const pl = players?.find?.(s.player);
          return pl?.photo ? playerPortrait(pl, 'card') : avatar(s.player, 'lg');
        })(),
        h('strong', { class: 'podium-name' }, playerName(s.player, players)),
        s.team && h('span', { class: 'podium-team' }, s.team),
        h('span', { class: 'podium-points' }, `${formatNumber(s.points)} pts`),
      ),
      h(
        'div',
        { class: 'podium-block', 'aria-hidden': 'true' },
        h('span', { class: 'podium-rank' }, place),
      ),
    );

  mount(
    container,
    h(
      'ol',
      { class: 'podium', 'aria-label': 'Top 3 of the points race' },
      step(second, 2),
      step(first, 1),
      step(third, 3),
    ),
  );
}

function movement(s) {
  if (typeof s.previousRank !== 'number') return null;
  const diff = s.previousRank - s.rank;
  if (diff > 0) return h('span', { class: 'move up', title: `Up ${diff}` }, `▲${diff}`);
  if (diff < 0) return h('span', { class: 'move down', title: `Down ${-diff}` }, `▼${-diff}`);
  return h('span', { class: 'move same', title: 'No change' }, '–');
}

function row(s, status, leaderPoints, players) {
  return h(
    'tr',
    { class: ['rank-row', status && 'is-qualified', s.rank <= 3 && `top-${s.rank}`] },
    h('td', { class: 'rank-cell' }, h('span', { class: 'rank-num' }, s.rank), movement(s)),
    h(
      'td',
      { class: 'player-cell' },
      avatar(s.player),
      h(
        'span',
        { class: 'player-info' },
        h('strong', {}, playerName(s.player, players)),
        typeof s.events === 'number' && h('span', { class: 'muted small' }, `${s.events} events`),
      ),
    ),
    h('td', { 'data-label': 'Team' }, s.team ?? '—'),
    h(
      'td',
      { class: 'num points-cell', 'data-label': 'Points' },
      h('strong', {}, formatNumber(s.points)),
      h('progress', {
        class: 'bar',
        max: String(leaderPoints),
        value: String(s.points),
        'aria-hidden': 'true',
      }),
    ),
    h(
      'td',
      { class: 'status-cell' },
      h('span', { class: ['tag', status ? 'tag-success' : 'tag-muted'] }, status ?? 'Outside'),
    ),
  );
}
