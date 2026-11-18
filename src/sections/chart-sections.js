import { mount } from '../lib/dom.js';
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
