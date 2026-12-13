import { h, mount, avatar, emptyState } from '../lib/dom.js';
import { formatDateTime, formatNumber } from '../lib/format.js';
import { leagueFact, notablePlayers, qualificationFact } from '../lib/players.js';
import { gameData } from './game-tag.js';
import { flag } from './player-link.js';
import { playerSocials } from './player-startgg.js';

const gameById = (games, id) => games.find((g) => g.id === id);

const ordinal = (n) => {
  const v = Number(n);
  if (!Number.isFinite(v)) return String(n);
  const s = ['th', 'st', 'nd', 'rd'];
  return `${v}${s[(v % 100 > 10 && v % 100 < 14) || v % 10 > 3 ? 0 : v % 10] ?? 'th'}`;
};

/**
 * Player photo when a licensed one exists (with its credit), otherwise an initials badge.
 * Photos must be self-hosted (CSP) and carry credit, license and source — see README.
 */
export function playerPortrait(p, size = 'xl') {
  if (p.photo?.src) {
    return h(
      'figure',
      { class: ['player-photo', `player-photo-${size}`] },
      h('img', {
        src: p.photo.src,
        alt: p.photo.alt ?? `${p.name}`,
        width: String(p.photo.width ?? 320),
        height: String(p.photo.height ?? 320),
        loading: size === 'xl' ? 'eager' : 'lazy',
        decoding: 'async',
      }),
      size === 'xl' &&
        h(
          'figcaption',
          {},
          'Photo: ',
          p.photo.sourceUrl
            ? h('a', { href: p.photo.sourceUrl, class: 'text-link' }, p.photo.credit)
            : p.photo.credit,
          p.photo.license &&
            h(
              'span',
              {},
              ' · ',
              p.photo.licenseUrl
                ? h('a', { href: p.photo.licenseUrl, class: 'text-link' }, p.photo.license)
                : p.photo.license,
            ),
        ),
    );
  }
  return avatar(p.name, size === 'xl' ? 'xl' : 'lg');
}

/** Profile header: portrait, name, team, games, mains and headline stats. */
export function renderPlayerProfile(container, p, { games = [] } = {}) {
  if (!p) {
    mount(container, emptyState('Player not found.'));
    return;
  }
  const stat = (label, value) =>
    value !== undefined &&
    value !== null &&
    value !== '' &&
    h('div', { class: 'player-stat' }, h('dt', {}, label), h('dd', {}, value));
  const best = p.rankings[0];

  mount(
    container,
    h(
      'div',
      { class: 'player-header' },
      playerPortrait(p, 'xl'),
      h(
        'div',
        { class: 'player-header-info' },
        h(
          'div',
          { class: 'card-tags' },
          p.games.map((id) => {
            const g = gameById(games, id);
            return (
              g && h('a', { class: 'game-tag', href: `/games/${g.id}/`, title: g.name }, g.short)
            );
          }),
          p.team && h('span', { class: 'tag tag-muted' }, p.team),
          p.country && flag(p.country, { showName: true }),
        ),
        p.aliases.length > 0 &&
          h('p', { class: 'muted small' }, `Also listed as ${p.aliases.join(', ')}`),
        p.characters.length > 0 &&
          h(
            'p',
            { class: 'player-mains' },
            h('span', { class: 'muted' }, 'Characters: '),
            p.characters.slice(0, 6).join(', '),
          ),
        h(
          'dl',
          { class: 'player-stats' },
          stat('Points race', best && `#${best.rank} · ${formatNumber(best.points)} pts`),
          stat('Titles', p.titles.length || '0'),
          stat('Top-8 finishes', p.placements.length || '0'),
          stat('Sets on record', p.matches.length || undefined),
          p.startgg?.record &&
            stat('Sets (12 months)', `${p.startgg.record.wins}–${p.startgg.record.losses}`),
        ),
        playerSocials(p),
      ),
    ),
  );
}

/** Points-race positions across circuits. */
export function renderPlayerStandings(container, p, { games = [] } = {}) {
  if (!p?.rankings.length) {
    mount(container);
    return;
  }
  mount(
    container,
    h(
      'ul',
      { class: 'standing-list' },
      p.rankings.map((r) =>
        h(
          'li',
          { class: 'card standing-item' },
          h('span', { class: 'standing-rank' }, `#${r.rank}`),
          h(
            'span',
            { class: 'player-info' },
            h('strong', {}, r.title ?? gameById(games, r.game)?.circuit),
            h(
              'span',
              { class: 'muted small' },
              `${formatNumber(r.points)} points · as of `,
              h('time', { datetime: r.asOf }, formatDateTime(r.asOf)),
            ),
          ),
          h('a', { class: 'section-link', href: `/games/${r.game}/` }, 'Standings →'),
        ),
      ),
    ),
  );
}

/** Team league qualifications (e.g. Street Fighter League regional champion), sourced. */
export function renderPlayerLeagues(container, p) {
  if (!p?.leagues?.length) {
    mount(container);
    return;
  }
  mount(
    container,
    h(
      'ul',
      { class: 'standing-list' },
      p.leagues.map((l) =>
        h(
          'li',
          { class: 'card standing-item' },
          h(
            'span',
            { class: 'player-info' },
            h('strong', {}, leagueFact(l)),
            l.teammates.length > 0 &&
              h('span', { class: 'muted small' }, `Teammates: ${l.teammates.join(', ')}`),
            h('span', { class: 'small' }, l.result),
            l.source &&
              h(
                'span',
                { class: 'muted small' },
                'Source: ',
                h('a', { href: l.source.url, class: 'text-link', rel: 'noopener' }, l.source.name),
              ),
          ),
          l.guide && h('a', { class: 'section-link', href: l.guide }, 'World Championship →'),
        ),
      ),
    ),
  );
}

/** World finals qualifications (e.g. Capcom Cup 13), each with its route and source. */
export function renderPlayerQualifications(container, p) {
  if (!p?.qualifications?.length) {
    mount(container);
    return;
  }
  mount(
    container,
    h(
      'ul',
      { class: 'standing-list' },
      p.qualifications.map((q) =>
        h(
          'li',
          { class: 'card standing-item' },
          h(
            'span',
            { class: 'player-info' },
            h('strong', {}, qualificationFact(q)),
            q.source &&
              h(
                'span',
                { class: 'muted small' },
                'Source: ',
                h('a', { href: q.source.url, class: 'text-link', rel: 'noopener' }, q.source.name),
              ),
          ),
          q.guide && h('a', { class: 'section-link', href: q.guide }, `${q.event} guide →`),
        ),
      ),
    ),
  );
}

/** Top-8 placements, newest first, each linked to its bracket. */
export function renderPlayerResults(container, p, { games = [] } = {}) {
  if (!p?.placements.length) {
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
        h('caption', { class: 'visually-hidden' }, `${p.name} tournament results`),
        h(
          'thead',
          {},
          h(
            'tr',
            {},
            h('th', { scope: 'col' }, 'Place'),
            h('th', { scope: 'col' }, 'Event'),
            h('th', { scope: 'col' }, 'Game'),
            h('th', { scope: 'col' }, 'Characters'),
          ),
        ),
        h(
          'tbody',
          {},
          p.placements.map((r) =>
            h(
              'tr',
              { class: ['result-row', r.place === '1' && 'is-title'] },
              h('td', { class: 'result-place', 'data-label': 'Place' }, ordinal(r.place)),
              h(
                'td',
                { 'data-label': 'Event' },
                h('a', { href: `/brackets/#${r.bracketId}`, class: 'text-link' }, r.event),
                r.dateLabel && h('span', { class: 'muted small' }, ` · ${r.dateLabel}`),
              ),
              h('td', { 'data-label': 'Game' }, gameById(games, r.game)?.short ?? ''),
              h(
                'td',
                { 'data-label': 'Characters', class: 'muted' },
                r.characters.join(', ') || '—',
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

/** Players directory: notable players as cards, filterable by game. */
export function renderPlayersDirectory(container, index, { games = [], limit } = {}) {
  const players = notablePlayers(index).slice(0, limit ?? Infinity);
  if (!players.length) {
    mount(container, emptyState('No player profiles yet.'));
    return;
  }
  mount(
    container,
    h(
      'div',
      { class: 'player-grid' },
      players.map((p) => {
        const best = p.rankings[0];
        const fact = best
          ? `#${best.rank} · ${formatNumber(best.points)} pts`
          : p.titles.length
            ? `${p.titles.length} title${p.titles.length > 1 ? 's' : ''}`
            : p.leagues?.length && p.placements.length < 2
              ? `${p.leagues[0].region} league champion`
              : p.qualifications?.length && p.placements.length < 2
                ? `Qualified for ${p.qualifications[0].event}`
                : `${p.placements.length} top-8 finishes`;
        return h(
          'article',
          { class: 'card player-card', dataset: gameData({ game: p.games }) },
          playerPortrait(p, 'card'),
          h(
            'div',
            { class: 'player-info' },
            h(
              'h3',
              { class: 'player-card-name' },
              p.country && flag(p.country),
              h('a', { href: `/players/${p.slug}/`, class: 'stretched-link' }, p.name),
            ),
            h(
              'span',
              { class: 'muted small' },
              [p.team, p.games.map((id) => gameById(games, id)?.short).join(' · ')]
                .filter(Boolean)
                .join(' · '),
            ),
            h('span', { class: 'player-card-fact' }, fact),
          ),
        );
      }),
    ),
  );
}
