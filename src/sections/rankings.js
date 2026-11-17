import { h, mount, avatar, emptyState } from '../lib/dom.js';
import { formatDateTime, formatNumber } from '../lib/format.js';

const COLS = 5;

/**
 * Points race table (rendered as cards on small screens via CSS).
 * Supports any number of qualification cutoffs; movement and events are optional fields.
 * @param {{ container: HTMLElement, sub: HTMLElement }} els
 * @param {{ cutoffs: Array<{rank:number,label:string,status:string}>, standings: Array }} data
 */
export function renderRankings({ container, sub }, data) {
  const { standings, source, asOf, note } = data;
  const cutoffs = [...(data.cutoffs ?? [])].sort((a, b) => a.rank - b.rank);
  const leaderPoints = standings[0]?.points || 1;

  mount(
    sub,
    h('span', {}, `${note ?? ''} `),
    source &&
      h(
        'span',
        {},
        'Standings as of ',
        h('time', { datetime: asOf }, formatDateTime(asOf)),
        ' from the ',
        h('a', { href: source.url, class: 'text-link' }, source.name),
        '.',
      ),
  );

  if (!standings.length) {
    mount(container, emptyState('Standings will appear once the season starts.'));
    return;
  }

  const statusFor = (rank) => cutoffs.find((c) => rank <= c.rank)?.status ?? null;

  const body = [];
  standings.forEach((s, i) => {
    body.push(row(s, statusFor(s.rank), leaderPoints));
    const next = standings[i + 1];
    // Draw a cutoff line between the last player inside a cutoff and the first outside it.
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
  );
}

function movement(s) {
  if (typeof s.previousRank !== 'number') return null;
  const diff = s.previousRank - s.rank;
  if (diff > 0) return h('span', { class: 'move up', title: `Up ${diff}` }, `▲${diff}`);
  if (diff < 0) return h('span', { class: 'move down', title: `Down ${-diff}` }, `▼${-diff}`);
  return h('span', { class: 'move same', title: 'No change' }, '–');
}

function row(s, status, leaderPoints) {
  const pct = Math.max(4, Math.round((s.points / leaderPoints) * 100));
  const bar = h('span', { class: 'bar-fill' });
  bar.style.setProperty('--pct', `${pct}%`);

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
        h('strong', {}, s.player),
        typeof s.events === 'number' && h('span', { class: 'muted small' }, `${s.events} events`),
      ),
    ),
    h('td', { 'data-label': 'Team' }, s.team ?? '—'),
    h(
      'td',
      { class: 'num points-cell', 'data-label': 'Points' },
      h('strong', {}, formatNumber(s.points)),
      h('span', { class: 'bar', 'aria-hidden': 'true' }, bar),
    ),
    h(
      'td',
      { class: 'status-cell' },
      h('span', { class: ['tag', status ? 'tag-success' : 'tag-muted'] }, status ?? 'Outside'),
    ),
  );
}
