import { h, mount, emptyState } from '../lib/dom.js';
import { formatDate, formatNumber, toDate } from '../lib/format.js';
import { isForGame, scopeToGame } from '../services/prepare.js';
import { renderPodium, renderRankings } from './rankings.js';
import { renderPointsChart } from './chart-sections.js';

const ALL = 'all';
const GAME_ITEM = '[data-game]:not([data-game-filter-ignore])';

/**
 * Show only cards for the selected game (or all). Cards carry data-game="<id …>".
 * Exported so sections that re-render (e.g. news search) can re-apply the filter.
 */
export function applyGameFilter(root = document) {
  const selected = root.body?.dataset.gameFilter ?? document.body.dataset.gameFilter ?? ALL;
  for (const el of root.querySelectorAll(`main ${GAME_ITEM}`)) {
    el.hidden = selected !== ALL && !el.dataset.game.split(' ').includes(selected);
  }
}

/** "All games / T8 / SF6 / …" chips that filter every game-tagged card on the page. */
export function renderGameFilter(container, games) {
  const select = (id) => {
    document.body.dataset.gameFilter = id;
    for (const chip of chips) chip.setAttribute('aria-pressed', String(chip.dataset.value === id));
    applyGameFilter(document);
  };
  const chip = (id, label, title) =>
    h(
      'button',
      {
        type: 'button',
        class: 'chip',
        title,
        'aria-pressed': String(id === ALL),
        dataset: { value: id },
        on: { click: () => select(id) },
      },
      label,
    );
  const chips = [chip(ALL, 'All games'), ...games.map((g) => chip(g.id, g.short, g.name))];
  mount(container, chips);
}

const upcoming = (showdowns, gameId) =>
  showdowns.find(
    (s) =>
      isForGame(s, gameId) &&
      s.tier !== 'Deadline' &&
      (toDate(s.startsAt)?.getTime() ?? 0) > Date.now(),
  );

/** Home page: one card per game with its leader, latest champion and next event. */
export function renderGameCards(container, data) {
  const { games = [], rankings = {}, showdowns = [], brackets = [] } = data;
  mount(
    container,
    h(
      'div',
      { class: 'game-grid' },
      games.map((g) => {
        const leader = rankings[g.id]?.standings?.[0];
        const champ = brackets.find((b) => isForGame(b, g.id) && b.champion);
        const next = upcoming(showdowns, g.id);
        const fact = (label, value) =>
          value && h('div', { class: 'game-fact' }, h('dt', {}, label), h('dd', {}, value));
        return h(
          'article',
          { class: 'card game-card', dataset: { gameCard: g.id } },
          h('span', { class: 'game-card-short', 'aria-hidden': 'true' }, g.short),
          h('h3', {}, h('a', { href: `/games/${g.id}/`, class: 'stretched-link' }, g.name)),
          h('p', { class: 'muted small' }, `${g.publisher} · ${g.circuit}`),
          h(
            'dl',
            { class: 'game-facts' },
            fact(
              'Points leader',
              leader && `${leader.player} · ${formatNumber(leader.points)} pts`,
            ),
            fact('Latest champion', champ && `${champ.champion} · ${champ.event}`),
            fact('Next up', next && `${next.name} · ${formatDate(next.startsAt, next.timeZone)}`),
          ),
          h('span', { class: 'game-card-cta' }, `${g.short} coverage →`),
        );
      }),
    ),
  );
}

/** Rankings page: each circuit's podium and table, one block per game. */
export function renderCircuits(container, data, { limit, players } = {}) {
  const ranked = (data.games ?? []).filter((g) => data.rankings?.[g.id]?.standings?.length);
  if (!ranked.length) {
    mount(container, emptyState('No points races are published yet.'));
    return;
  }
  mount(
    container,
    ranked.map((g) => {
      const scoped = scopeToGame(data, g.id);
      const podium = h('div');
      const chart = h('div', { class: 'circuit-chart' });
      const table = h('div');
      renderPodium(podium, scoped.rankings, { players });
      renderPointsChart(chart, scoped.rankings, { players, limit: 20 });
      renderRankings(table, scoped.rankings, { limit, from: 3, players });
      return h(
        'section',
        { class: 'circuit', id: `circuit-${g.id}`, 'aria-labelledby': `circuit-title-${g.id}` },
        h(
          'header',
          { class: 'section-head' },
          h(
            'div',
            {},
            h('p', { class: 'eyebrow' }, g.name),
            h('h2', { id: `circuit-title-${g.id}` }, scoped.rankings.title ?? g.circuit),
          ),
          h(
            'a',
            { class: 'section-link', href: `/games/${g.id}/` },
            `${g.short} hub `,
            h('span', { 'aria-hidden': 'true' }, '→'),
          ),
        ),
        podium,
        chart,
        table,
      );
    }),
    h(
      'p',
      { class: 'source-line' },
      'Games without a public points race (',
      (data.games ?? [])
        .filter((g) => !ranked.includes(g))
        .map((g) => g.name)
        .join(', ') || 'none',
      ') are covered through their results and brackets.',
    ),
  );
}
