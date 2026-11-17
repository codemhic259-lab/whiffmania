import { h, mount, avatar, emptyState } from '../lib/dom.js';
import { formatNumber } from '../lib/format.js';

const ALL = 'All regions';

/**
 * Points race table (rendered as cards on small screens via CSS).
 * @param {{ container: HTMLElement, regionSelect: HTMLSelectElement, sub: HTMLElement }} els
 * @param {{ qualifyCount: number, standings: Array }} data
 */
export function renderRankings({ container, regionSelect, sub }, data) {
  const { qualifyCount, standings } = data;
  const leaderPoints = standings[0]?.points || 1;
  const regions = [ALL, ...[...new Set(standings.map((s) => s.region))].sort()];

  sub.textContent = `Top ${qualifyCount} after the final event qualify for the Finals.`;
  mount(
    regionSelect,
    regions.map((r) => h('option', { value: r }, r)),
  );
  regionSelect.addEventListener('change', () => update(regionSelect.value));

  function update(region) {
    const rows = region === ALL ? standings : standings.filter((s) => s.region === region);
    if (!rows.length) {
      mount(container, emptyState('No players in this region yet.'));
      return;
    }

    const body = [];
    rows.forEach((s, i) => {
      const prev = rows[i - 1];
      // Draw the cutoff line between the last qualifier and the first non-qualifier.
      if (prev && prev.rank <= qualifyCount && s.rank > qualifyCount) {
        body.push(
          h(
            'tr',
            { class: 'cutoff-row' },
            h('td', { colspan: '6' }, h('span', {}, `Qualification cutoff · Top ${qualifyCount}`)),
          ),
        );
      }
      body.push(row(s, qualifyCount, leaderPoints));
    });

    mount(
      container,
      h(
        'div',
        { class: 'card table-card' },
        h(
          'table',
          { class: 'rank-table' },
          h('caption', { class: 'visually-hidden' }, 'Finals points race standings'),
          h(
            'thead',
            {},
            h(
              'tr',
              {},
              h('th', { scope: 'col' }, '#'),
              h('th', { scope: 'col' }, 'Player'),
              h('th', { scope: 'col' }, 'Region'),
              h('th', { scope: 'col', class: 'num' }, 'Events'),
              h('th', { scope: 'col', class: 'num' }, 'Points'),
              h('th', { scope: 'col' }, h('span', { class: 'visually-hidden' }, 'Status')),
            ),
          ),
          h('tbody', {}, body),
        ),
      ),
    );
  }

  update(ALL);
}

function movement(s) {
  const diff = s.previousRank - s.rank;
  if (diff > 0) return h('span', { class: 'move up', title: `Up ${diff}` }, `▲${diff}`);
  if (diff < 0) return h('span', { class: 'move down', title: `Down ${-diff}` }, `▼${-diff}`);
  return h('span', { class: 'move same', title: 'No change' }, '–');
}

function row(s, qualifyCount, leaderPoints) {
  const qualified = s.rank <= qualifyCount;
  const pct = Math.max(4, Math.round((s.points / leaderPoints) * 100));
  const bar = h('span', { class: 'bar-fill' });
  bar.style.setProperty('--pct', `${pct}%`);

  return h(
    'tr',
    { class: ['rank-row', qualified && 'is-qualified', s.rank <= 3 && `top-${s.rank}`] },
    h('td', { class: 'rank-cell' }, h('span', { class: 'rank-num' }, s.rank), movement(s)),
    h(
      'td',
      { class: 'player-cell' },
      avatar(s.player),
      h(
        'span',
        { class: 'player-info' },
        h('strong', {}, s.player),
        h('span', { class: 'muted small' }, `${s.main} · ${s.country}`),
      ),
    ),
    h('td', { 'data-label': 'Region' }, s.region),
    h('td', { class: 'num', 'data-label': 'Events' }, s.events),
    h(
      'td',
      { class: 'num points-cell', 'data-label': 'Points' },
      h('strong', {}, formatNumber(s.points)),
      h('span', { class: 'bar', 'aria-hidden': 'true' }, bar),
    ),
    h(
      'td',
      { class: 'status-cell' },
      h(
        'span',
        { class: ['tag', qualified ? 'tag-success' : 'tag-muted'] },
        qualified ? 'In' : 'Chasing',
      ),
    ),
  );
}
