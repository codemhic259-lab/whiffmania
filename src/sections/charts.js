/**
 * Charts, following the site's dataviz rules:
 *  - ranked bars: one hue, ≤16px thick, 4px rounded data end, square at the baseline,
 *    value at the tip; "emphasis" (accent vs grey) only where qualification matters
 *  - names/values are HTML text (crisp and responsive); bars are tiny SVGs sized in %
 *    so no inline styles are needed (strict CSP) and nothing scales unreadably on phones
 *  - every chart sits next to a table/list with the same numbers (the table view)
 */
import { h } from '../lib/dom.js';
import { formatNumber, toDate } from '../lib/format.js';

const SVG = 'http://www.w3.org/2000/svg';

/** Minimal SVG element factory (attributes only; text via textContent). */
export function s(tag, attrs = {}, ...children) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null && v !== false) el.setAttribute(k, String(v));
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

const pct = (n) => `${Math.max(0, Math.min(100, n)).toFixed(2)}%`;

/** One bar: rounded data end, square baseline (a 4px square rect covers the left rounding). */
function bar(fraction) {
  if (!(fraction > 0)) return s('svg', { class: 'bar-svg', 'aria-hidden': 'true' });
  const width = pct(Math.max(fraction * 100, 1.5));
  return s(
    'svg',
    { class: 'bar-svg', 'aria-hidden': 'true', focusable: 'false' },
    s('rect', { class: 'bar-fill', x: 0, y: 0, width, height: '100%', rx: 4, ry: 4 }),
    s('rect', { class: 'bar-fill', x: 0, y: 0, width: 4, height: '100%' }),
  );
}

/**
 * Ranked horizontal bar chart.
 * @param {{ title: string, rows: Array<{ label: any, value: number, muted?: boolean }>,
 *   cutoffs?: Array<{ afterIndex: number, label: string }>, legend?: Array<{ label: string, muted?: boolean }>,
 *   format?: (n: number) => string, note?: any }} opts
 */
export function barChart({ title, rows, cutoffs = [], legend, format = formatNumber, note }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  const items = [];
  rows.forEach((r, i) => {
    items.push(
      h(
        'li',
        { class: ['bar-row', r.muted && 'is-muted'] },
        h('span', { class: 'bar-label' }, r.label),
        h('span', { class: 'bar-track' }, bar(r.value / max)),
        h('span', { class: 'bar-value' }, format(r.value)),
      ),
    );
    for (const c of cutoffs.filter((x) => x.afterIndex === i)) {
      items.push(h('li', { class: 'bar-cutoff', 'aria-hidden': 'true' }, h('span', {}, c.label)));
    }
  });

  return h(
    'figure',
    { class: 'chart card' },
    h(
      'figcaption',
      { class: 'chart-head' },
      h('span', { class: 'chart-title' }, title),
      legend &&
        h(
          'span',
          { class: 'chart-legend' },
          legend.map((l) =>
            h(
              'span',
              { class: 'legend-item' },
              h('span', { class: ['legend-swatch', l.muted && 'is-muted'], 'aria-hidden': 'true' }),
              l.label,
            ),
          ),
        ),
    ),
    h('ol', { class: 'bar-chart' }, items),
    note && h('p', { class: 'chart-note' }, note),
  );
}

const PLACE_TICKS = [1, 2, 4, 8, 16, 32, 64];
const ordinal = (n) => {
  const v = Number(n);
  const suf = ['th', 'st', 'nd', 'rd'];
  return `${v}${suf[(v % 100 > 10 && v % 100 < 14) || v % 10 > 3 ? 0 : v % 10] ?? 'th'}`;
};

/**
 * Results timeline: one dot per dated top-8 finish; up = better (log scale on placing).
 * Returns null when fewer than `min` dated results (not enough to show a trend).
 */
export function resultsTimeline(placements, { title, min = 3 } = {}) {
  const pts = placements
    .map((p) => ({ ...p, t: toDate(p.sortDate)?.getTime(), place: Number(p.place) }))
    .filter((p) => Number.isFinite(p.t) && Number.isFinite(p.place) && p.place > 0)
    .sort((a, b) => a.t - b.t);
  if (pts.length < min) return null;

  const maxPlace = Math.max(...pts.map((p) => p.place), 8);
  const ticks = PLACE_TICKS.filter((t) => t <= maxPlace * 1.01);
  const top = 16;
  const bottom = 148;
  const yOf = (place) => top + (Math.log2(place) / Math.log2(ticks.at(-1))) * (bottom - top);
  const t0 = pts[0].t;
  const t1 = pts.at(-1).t;
  // Plot area spans 14%–96% of the width (left margin holds the placing labels).
  const xOf = (t) => (t1 === t0 ? 55 : 14 + ((t - t0) / (t1 - t0)) * 82);
  const monthYear = (t) =>
    new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
      t,
    );

  const svg = s(
    'svg',
    {
      class: 'timeline-svg',
      role: 'img',
      'aria-label': `${title}: ${pts.map((p) => `${ordinal(p.place)} at ${p.event}`).join('; ')}`,
    },
    ticks.map((t) => [
      s('line', { class: 'grid-line', x1: '14%', x2: '96%', y1: yOf(t), y2: yOf(t) }),
      s('text', { class: 'axis-label', x: '11%', y: yOf(t) + 4, 'text-anchor': 'end' }, ordinal(t)),
    ]),
    s('text', { class: 'axis-label', x: '14%', y: 172, 'text-anchor': 'start' }, monthYear(t0)),
    t1 !== t0 &&
      s('text', { class: 'axis-label', x: '96%', y: 172, 'text-anchor': 'end' }, monthYear(t1)),
    pts.map((p) =>
      s(
        'circle',
        {
          class: ['timeline-dot', p.place === 1 && 'is-title'].filter(Boolean).join(' '),
          cx: pct(xOf(p.t)),
          cy: yOf(p.place),
          r: 6,
        },
        s('title', {}, `${ordinal(p.place)} · ${p.event}${p.dateLabel ? ` (${p.dateLabel})` : ''}`),
      ),
    ),
  );

  return h(
    'figure',
    { class: 'chart card' },
    h('figcaption', { class: 'chart-head' }, h('span', { class: 'chart-title' }, title)),
    svg,
    h('p', { class: 'chart-note' }, 'Higher is better. Every result is listed in the table below.'),
  );
}
