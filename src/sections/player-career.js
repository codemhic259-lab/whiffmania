/**
 * Whole-career sections from start.gg (src/data/players.careers.json): totals, record per
 * game title (older versions such as Tekken 7 included), win rate by year, career
 * head-to-head. Every top-8 finish is rendered at build time (build/career-html.js).
 * start.gg only covers events it hosted (widely used by the FGC from about 2018), which
 * the section says plainly.
 */
import { h, mount } from '../lib/dom.js';
import { formatDate, formatNumber } from '../lib/format.js';
import { barChart } from './charts.js';
import { playerName } from './player-link.js';
import { link } from './player-startgg.js';
import { h2hPairs, pairPath } from '../lib/h2h.js';

// Rivalries with a head-to-head page (computed once per player index).
const pairsFor = new WeakMap();
const allPairs = (players) => {
  if (!players?.list) return [];
  if (!pairsFor.has(players)) pairsFor.set(players, h2hPairs(players));
  return pairsFor.get(players);
};
const slugsFor = new WeakMap();
const pairSlugs = (players) => {
  if (!players?.list) return new Set();
  if (!slugsFor.has(players)) slugsFor.set(players, new Set(allPairs(players).map((x) => x.slug)));
  return slugsFor.get(players);
};

/**
 * Head-to-head pages for this player that the career table doesn't already link. The
 * table only lists a player's most-played opponents, so a rivalry recorded from the other
 * player's side (Arslan Ash vs AK) would otherwise have no link from this profile.
 */
function otherRivalries(p, listed, players) {
  const seen = new Set(listed.map((name) => players?.find?.(name)?.slug).filter(Boolean));
  const rows = allPairs(players)
    .filter((x) => x.a.slug === p.slug || x.b.slug === p.slug)
    .map((x) => (x.a.slug === p.slug ? { x, o: x.b } : { x, o: x.a }))
    .filter(({ o }) => !seen.has(o.slug));
  if (!rows.length) return null;
  return h(
    'p',
    { class: 'more-h2h small' },
    'More head-to-heads: ',
    rows.flatMap(({ x, o }, i) => [
      i > 0 && ', ',
      h('a', { class: 'text-link', href: pairPath(x.a.slug, x.b.slug) }, `vs ${o.name}`),
      ` (${x.sets} sets)`,
    ]),
  );
}

const MIN_SETS_PER_YEAR = 10;

const pct = (wins, losses) => (wins + losses ? Math.round((wins / (wins + losses)) * 100) : 0);

/** "2018-03-04" → "4 Mar 2018"; a bare year stays a year. */
const sinceLabel = (since) => (/^\d{4}$/.test(String(since)) ? String(since) : formatDate(since));

const titleTag = (t) =>
  h('span', { class: 'game-tag', title: t.name, dataset: { gameTag: t.game } }, t.short);

const tile = (label, value, note) =>
  h(
    'div',
    { class: 'card stat-tile' },
    h('dt', { class: 'stat-label' }, label),
    h('dd', { class: 'stat-value' }, value),
    note && h('dd', { class: 'stat-note muted small' }, note),
  );

function table(caption, head, rows) {
  return h(
    'div',
    { class: 'card table-card' },
    h(
      'table',
      { class: 'results-table is-labelled' },
      h('caption', { class: 'table-caption' }, caption),
      h(
        'thead',
        {},
        h(
          'tr',
          {},
          head.map((c) => h('th', { scope: 'col' }, c)),
        ),
      ),
      h('tbody', {}, rows),
    ),
  );
}

/** Career totals, per-title table, win rate by year and head-to-head. */
/** "Head-to-head" link when the rivalry has its own page. */
function h2hLink(p, opponentName, players) {
  const o = players?.find?.(opponentName);
  if (!o || !p?.slug) return null;
  const path = pairPath(p.slug, o.slug);
  if (!pairSlugs(players).has(path.split('/')[2])) return null;
  return h(
    'a',
    {
      class: 'h2h-mini text-link',
      href: path,
      'aria-label': `${p.name} vs ${o.name} head-to-head`,
    },
    'Head-to-head',
  );
}

export function renderPlayerCareer(container, p, { players } = {}) {
  const c = p?.career;
  if (!c || (!c.record && !c.events)) {
    mount(container);
    return;
  }
  const { wins = 0, losses = 0 } = c.record ?? {};
  const years = (c.byYear ?? []).filter((y) => y.wins + y.losses >= MIN_SETS_PER_YEAR);
  const best = years.reduce(
    (a, y) => (a === null || pct(y.wins, y.losses) > pct(a.wins, a.losses) ? y : a),
    null,
  );

  mount(
    container,
    h(
      'p',
      { class: 'career-intro muted' },
      `Every singles set and result on start.gg since ${sinceLabel(c.since)}, `,
      'including older versions of each game. Events run on other platforms before start.gg ',
      'was widely used (around 2018) are not included.',
    ),
    h(
      'dl',
      { class: 'stat-tiles' },
      wins + losses > 0 &&
        tile(
          'Career set record',
          `${formatNumber(wins)}–${formatNumber(losses)}`,
          `${formatNumber(wins + losses)} sets`,
        ),
      wins + losses > 0 &&
        tile('Set win rate', `${pct(wins, losses)}%`, 'Excludes DQs and forfeits'),
      tile('Titles', formatNumber(c.titles), 'Singles events won'),
      tile('Top-8 finishes', formatNumber(c.top8), `From ${formatNumber(c.events)} events`),
    ),
    c.byTitle?.length > 0 &&
      table(
        'By game',
        ['Game', 'Sets', 'Win rate', 'Events', 'Titles', 'Top 8s'],
        c.byTitle.map((t) =>
          h(
            'tr',
            { class: 'result-row' },
            h('td', { 'data-label': 'Game' }, titleTag(t)),
            h('td', { 'data-label': 'Sets', class: 'h2h-score' }, `${t.wins}–${t.losses}`),
            h(
              'td',
              { 'data-label': 'Win rate' },
              t.wins + t.losses ? `${pct(t.wins, t.losses)}%` : '—',
            ),
            h('td', { 'data-label': 'Events' }, formatNumber(t.events)),
            h('td', { 'data-label': 'Titles' }, formatNumber(t.titles)),
            h('td', { 'data-label': 'Top 8s' }, formatNumber(t.top8)),
          ),
        ),
      ),
    h(
      'div',
      { class: 'form-grid' },
      years.length > 1 &&
        barChart({
          title: 'Set win rate by year',
          rows: years.map((y) => ({
            label: String(y.year),
            value: pct(y.wins, y.losses),
            muted: y !== best,
          })),
          format: (n) => `${n}%`,
          note: `Best year highlighted. Years with at least ${MIN_SETS_PER_YEAR} sets.`,
        }),
      c.h2h?.length > 0 &&
        table(
          'Career head-to-head vs profiled players',
          ['Opponent', 'Sets'],
          c.h2h.map((r) =>
            h(
              'tr',
              { class: ['result-row', r.wins > r.losses && 'is-title'] },
              h(
                'td',
                { 'data-label': 'Opponent' },
                h('span', {}, playerName(r.opponent, players)),
                h2hLink(p, r.opponent, players),
              ),
              h('td', { 'data-label': 'Sets', class: 'h2h-score' }, `${r.wins}–${r.losses}`),
            ),
          ),
        ),
    ),
    otherRivalries(
      p,
      (c.h2h ?? []).map((r) => r.opponent),
      players,
    ),
    h(
      'p',
      { class: 'source-line' },
      'Source: ',
      link('https://www.start.gg/', 'start.gg'),
      c.updatedAt && ` · updated ${formatDate(c.updatedAt.slice(0, 10))}.`,
    ),
  );
}
