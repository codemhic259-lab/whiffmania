/**
 * Player sections built from start.gg data (src/data/players.startgg.json):
 * set record, head-to-head against other profiled players, characters played, socials
 * and every recent singles result. Everything links back to start.gg as the source.
 */
import { h, mount } from '../lib/dom.js';
import { formatDate, formatNumber } from '../lib/format.js';
import { safeUrl } from '../lib/safe-url.js';
import { barChart } from './charts.js';
import { playerName } from './player-link.js';

const gameById = (games, id) => games.find((g) => g.id === id);

export const ordinal = (n) => {
  const v = Number(n);
  if (!Number.isFinite(v)) return String(n);
  const s = ['th', 'st', 'nd', 'rd'];
  return `${v}${s[(v % 100 > 10 && v % 100 < 14) || v % 10 > 3 ? 0 : v % 10] ?? 'th'}`;
};

export const link = (url, text, cls = 'text-link') => {
  const href = safeUrl(url);
  return href ? h('a', { href, class: cls, rel: 'noopener' }, text) : text;
};

const sinceLabel = (sg) => (sg?.since ? `since ${formatDate(sg.since)}` : 'last 12 months');

/** Connected X / Twitch accounts and the start.gg profile, as small link chips. */
export function playerSocials(p) {
  const sg = p?.startgg;
  if (!sg) return null;
  const links = [
    ...(sg.socials ?? []).map((s) => ({ url: s.url, text: `${s.type} @${s.handle}` })),
    sg.profileUrl && { url: sg.profileUrl, text: 'start.gg profile' },
  ].filter((l) => l && safeUrl(l.url));
  if (!links.length) return null;
  return h(
    'ul',
    { class: 'social-links', 'aria-label': `${p.name} elsewhere` },
    links.map((l) => h('li', {}, link(l.url, l.text, 'social-link'))),
  );
}

/** Record, win rate, characters chart and head-to-head. */
export function renderPlayerForm(container, p, { players } = {}) {
  const sg = p?.startgg;
  const hasData = sg && (sg.record || sg.characters.length || sg.h2h.length);
  if (!hasData) {
    mount(container);
    return;
  }
  const { wins = 0, losses = 0 } = sg.record ?? {};
  const total = wins + losses;
  const tile = (label, value, note) =>
    h(
      'div',
      { class: 'card stat-tile' },
      h('dt', { class: 'stat-label' }, label),
      h('dd', { class: 'stat-value' }, value),
      note && h('dd', { class: 'stat-note muted small' }, note),
    );

  mount(
    container,
    total > 0 &&
      h(
        'dl',
        { class: 'stat-tiles' },
        tile('Set record', `${wins}–${losses}`, `${total} sets ${sinceLabel(sg)}`),
        tile('Set win rate', `${Math.round((wins / total) * 100)}%`, 'Excludes DQs and forfeits'),
        tile('Events entered', formatNumber(sg.recentResults.length), 'Singles, games we cover'),
      ),
    h(
      'div',
      { class: 'form-grid' },
      sg.characters.length > 0 &&
        barChart({
          title: 'Characters played',
          rows: sg.characters.slice(0, 8).map((c, i) => ({
            label: c.name,
            value: c.games,
            muted: i > 0,
          })),
          format: (n) => `${formatNumber(n)} ${n === 1 ? 'game' : 'games'}`,
          note: 'Games with a character reported on start.gg, from their most recent sets.',
        }),
      sg.h2h.length > 0 &&
        h(
          'div',
          { class: 'card table-card' },
          h(
            'table',
            { class: 'results-table h2h-table is-labelled' },
            h('caption', { class: 'table-caption' }, 'Head-to-head vs profiled players'),
            h(
              'thead',
              {},
              h('tr', {}, h('th', { scope: 'col' }, 'Opponent'), h('th', { scope: 'col' }, 'Sets')),
            ),
            h(
              'tbody',
              {},
              sg.h2h
                .slice(0, 10)
                .map((r) =>
                  h(
                    'tr',
                    { class: ['result-row', r.wins > r.losses && 'is-title'] },
                    h(
                      'td',
                      { 'data-label': 'Opponent' },
                      h('span', {}, playerName(r.opponent, players)),
                    ),
                    h('td', { 'data-label': 'Sets', class: 'h2h-score' }, `${r.wins}–${r.losses}`),
                  ),
                ),
            ),
          ),
        ),
    ),
    h(
      'p',
      { class: 'source-line' },
      'Source: ',
      link(sg.profileUrl ?? 'https://www.start.gg/', 'start.gg'),
      ` · singles sets ${sinceLabel(sg)}.`,
    ),
  );
}

/** Every recent singles result in a covered game (not just top 8s). */
export function renderPlayerRecentResults(container, p, { games = [] } = {}) {
  const rows = p?.startgg?.recentResults ?? [];
  if (!rows.length) {
    mount(container);
    return;
  }
  mount(
    container,
    h(
      'div',
      { class: 'card table-card' },
      h(
        'table',
        { class: 'results-table' },
        h('caption', { class: 'visually-hidden' }, `${p.name} recent results on start.gg`),
        h(
          'thead',
          {},
          h(
            'tr',
            {},
            h('th', { scope: 'col' }, 'Place'),
            h('th', { scope: 'col' }, 'Tournament'),
            h('th', { scope: 'col' }, 'Game'),
            h('th', { scope: 'col' }, 'Entrants'),
          ),
        ),
        h(
          'tbody',
          {},
          rows.map((r) =>
            h(
              'tr',
              { class: ['result-row', r.placement === 1 && 'is-title'] },
              h('td', { class: 'result-place', 'data-label': 'Place' }, ordinal(r.placement)),
              h(
                'td',
                { 'data-label': 'Tournament' },
                link(r.url, r.tournament ?? r.event ?? 'Event'),
                r.date &&
                  h(
                    'span',
                    { class: 'muted small' },
                    ' · ',
                    h('time', { datetime: r.date }, formatDate(r.date)),
                  ),
                r.online && h('span', { class: 'muted small' }, ' · Online'),
              ),
              h('td', { 'data-label': 'Game' }, gameById(games, r.game)?.short ?? ''),
              h(
                'td',
                { 'data-label': 'Entrants', class: 'muted' },
                r.entrants ? `${formatNumber(r.entrants)} entrants` : '—',
              ),
            ),
          ),
        ),
      ),
    ),
  );
}
