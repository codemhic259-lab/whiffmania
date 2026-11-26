import { h, mount } from '../lib/dom.js';
import { formatNumber } from '../lib/format.js';
import {
  characterPath,
  characterStats,
  formatShare,
  hasCharacterPage,
  MIN_PLAYERS,
} from '../lib/characters.js';
import { barChart, resultsTimeline } from './charts.js';
import { playerName } from './player-link.js';

/**
 * Points race as ranked bars. Players inside the widest qualification cutoff are in the
 * accent colour, the rest grey (emphasis); each cutoff is a labelled divider.
 */
export function renderPointsChart(container, rankings, { players, limit = 16 } = {}) {
  const standings = rankings?.standings?.slice(0, limit) ?? [];
  if (standings.length < 3) {
    mount(container);
    return;
  }
  const cutoffs = [...(rankings.cutoffs ?? [])].sort((a, b) => a.rank - b.rank);
  const widest = cutoffs.at(-1)?.rank ?? Infinity;
  const rows = standings.map((s) => ({
    label: [`${s.rank}. `, playerName(s.player, players)],
    value: s.points,
    muted: s.rank > widest,
  }));
  const dividers = cutoffs
    .map((c) => ({
      afterIndex: standings.findLastIndex((s) => s.rank <= c.rank),
      label: c.label,
    }))
    .filter((d) => d.afterIndex >= 0 && d.afterIndex < standings.length - 1);

  mount(
    container,
    barChart({
      title: `${rankings.title ?? 'Points race'}: top ${standings.length} by points`,
      rows,
      cutoffs: dividers,
      legend: rows.some((r) => r.muted)
        ? [{ label: `Inside top ${widest}` }, { label: 'Outside', muted: true }]
        : undefined,
    }),
  );
}

/** Players with the most top-8 finishes across the tracked brackets (one hue). */
export function renderTop8Chart(container, brackets, { players, limit = 8 } = {}) {
  const counts = new Map();
  for (const b of brackets ?? []) {
    for (const p of b.placements ?? []) {
      const key = players?.find?.(p.player)?.key ?? p.player.toLowerCase();
      const entry = counts.get(key) ?? {
        name: players?.find?.(p.player)?.name ?? p.player,
        n: 0,
        titles: 0,
      };
      entry.n += 1;
      if (p.place === '1') entry.titles += 1;
      counts.set(key, entry);
    }
  }
  const ranked = [...counts.values()]
    .sort((a, b) => b.n - a.n || b.titles - a.titles || a.name.localeCompare(b.name))
    .slice(0, limit);
  if (ranked.length < 3 || ranked[0].n < 2) {
    mount(container);
    return;
  }
  mount(
    container,
    barChart({
      title: `Most top-8 finishes across ${brackets.length} tracked events`,
      rows: ranked.map((r) => ({ label: playerName(r.name, players), value: r.n })),
      format: (n) => `${n}`,
      note: 'Counts only the brackets on this site. Full results are on the Brackets page.',
    }),
  );
}

/** A player's top-8 finishes over time (shown when there are 3+ dated results). */
export function renderPlayerTimeline(container, player) {
  const chart =
    player && resultsTimeline(player.placements, { title: `${player.name}'s results over time` });
  if (chart) mount(container, chart);
  else mount(container);
}

/**
 * Most-picked characters in one game, from the start.gg picks of profiled players, two
 * ways: share of games played (heavy players count more) and share of players who play
 * the character regularly (each player counts once). The table lists both, and whose
 * main it is. Hidden when the sample is too small to say anything.
 */
export function renderCharacterStats(container, gameId, { players, limit = 10 } = {}) {
  const stats = characterStats(players, gameId);
  if (stats.players < MIN_PLAYERS || stats.rows.length < 3) {
    mount(container);
    return;
  }
  // stats.rows is in pick-rank order: most players first.
  const byPlayers = stats.rows.slice(0, limit);
  const byGames = [...stats.rows]
    .sort((a, b) => b.games - a.games || a.name.localeCompare(b.name))
    .slice(0, limit);
  // Table: the top characters by either measure, in pick-rank order.
  const rank = new Map(stats.rows.map((r, i) => [r, i]));
  const top = [...new Set([...byPlayers, ...byGames])].sort((a, b) => rank.get(a) - rank.get(b));
  const mainsOf = (r) =>
    r.mains.length
      ? r.mains.map((p, i) => [i > 0 && ', ', playerName(p.name, players)])
      : h('span', { class: 'muted' }, '—');
  mount(
    container,
    h(
      'p',
      { class: 'character-summary muted' },
      `${formatNumber(stats.games)} games by ${stats.players} profiled players. `,
      'Characters are ranked by how many players play them regularly, each player counted once; share of games shows what gets played most.',
    ),
    h(
      'div',
      { class: 'character-charts' },
      barChart({
        title: 'Share of players who play it',
        rows: byPlayers.map((r) => ({ label: r.name, value: r.playerShare })),
        format: formatShare,
      }),
      barChart({
        title: 'Share of games played',
        rows: byGames.map((r) => ({ label: r.name, value: r.share })),
        format: formatShare,
      }),
    ),
    h(
      'div',
      { class: 'table-scroll' },
      h(
        'table',
        { class: 'results-table character-table is-labelled' },
        h('caption', { class: 'visually-hidden' }, 'Who plays each character'),
        h(
          'thead',
          {},
          h(
            'tr',
            {},
            h('th', { scope: 'col' }, 'Character'),
            h('th', { scope: 'col' }, 'Share of games'),
            h('th', { scope: 'col' }, 'Players'),
            h('th', { scope: 'col' }, 'Main for'),
          ),
        ),
        h(
          'tbody',
          {},
          top.map((r) =>
            h(
              'tr',
              { class: 'result-row' },
              h(
                'th',
                { scope: 'row', 'data-label': 'Character' },
                hasCharacterPage(r, stats)
                  ? h('a', { class: 'text-link', href: characterPath(gameId, r.name) }, r.name)
                  : r.name,
              ),
              h('td', { 'data-label': 'Share of games' }, formatShare(r.share)),
              h(
                'td',
                { 'data-label': 'Players' },
                `${r.players.length} (${formatShare(r.playerShare)})`,
              ),
              h('td', { 'data-label': 'Main for' }, mainsOf(r)),
            ),
          ),
        ),
      ),
    ),
    h(
      'p',
      { class: 'source-line' },
      'Source: character picks recorded on ',
      h('a', { class: 'text-link', href: 'https://www.start.gg/' }, 'start.gg'),
      ' in profiled players’ sets: their whole start.gg career where we have it, otherwise their most recent sets. Organisers record picks mostly for streamed and top-cut matches. A player plays a character regularly if it is their main (their most-picked character) or at least 10% of their recorded games. Only players with a profile on this site are counted.',
    ),
  );
}
