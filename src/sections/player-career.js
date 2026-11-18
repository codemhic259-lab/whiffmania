/**
 * Whole-career sections from start.gg (src/data/players.careers.json): totals, record per
 * game title (older versions such as Tekken 7 included), win rate by year, career
 * head-to-head and every top-8 finish. start.gg only covers events it hosted (widely
 * used by the FGC from about 2018), which the section says plainly.
 */
import { h, mount } from '../lib/dom.js';
import { formatDate, formatNumber } from '../lib/format.js';
import { barChart } from './charts.js';
import { playerName } from './player-link.js';
import { link, ordinal } from './player-startgg.js';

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

function table(caption, head, rows, { visuallyHiddenCaption = false, labelled = true } = {}) {
  return h(
    'div',
    { class: 'card table-card' },
    h(
      'table',
      { class: ['results-table', labelled && 'is-labelled'] },
      h('caption', { class: visuallyHiddenCaption ? 'visually-hidden' : 'table-caption' }, caption),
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
              h('td', { 'data-label': 'Opponent' }, h('span', {}, playerName(r.opponent, players))),
              h('td', { 'data-label': 'Sets', class: 'h2h-score' }, `${r.wins}–${r.losses}`),
            ),
          ),
        ),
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

/** Every career top-8 finish (newest first). */
export function renderPlayerCareerResults(container, p) {
  const rows = p?.career?.highlights ?? [];
  if (!rows.length) {
    mount(container);
    return;
  }
  const names = new Map((p.career.byTitle ?? []).map((t) => [t.short, t.name]));
  mount(
    container,
    table(
      `${p.name} career top-8 finishes on start.gg`,
      ['Place', 'Tournament', 'Game', 'Entrants'],
      rows.map((r) =>
        h(
          'tr',
          { class: ['result-row', r.placement === 1 && 'is-title'] },
          h('td', { class: 'result-place', 'data-label': 'Place' }, ordinal(r.placement)),
          h(
            'td',
            { 'data-label': 'Tournament' },
            link(r.url, r.tournament || 'Event'),
            r.date &&
              h(
                'span',
                { class: 'muted small' },
                ' · ',
                h('time', { datetime: r.date }, formatDate(r.date)),
              ),
            r.online && h('span', { class: 'muted small' }, ' · Online'),
          ),
          h(
            'td',
            { 'data-label': 'Game' },
            titleTag({ short: r.short, name: names.get(r.short) ?? r.short, game: r.game }),
          ),
          h(
            'td',
            { 'data-label': 'Entrants', class: 'muted' },
            r.entrants ? `${formatNumber(r.entrants)} entrants` : '—',
          ),
        ),
      ),
      { visuallyHiddenCaption: true, labelled: false },
    ),
  );
}
