/**
 * Head-to-head pages (/head-to-head/<a>-vs-<b>/) for pairs of profiled players who have
 * met often enough on start.gg. Built from each player's whole-career data
 * (players.careers.json), which counts sets across every game on start.gg.
 *
 * Shared by the build (one page per pair) and the player profile (links to the pages),
 * so both always agree on which pages exist.
 */

/** Pairs need at least this many sets for a page. */
export const H2H_MIN_SETS = 5;

/** URL slug for a pair: the two player slugs in alphabetical order. */
export const pairSlug = (slugA, slugB) => [slugA, slugB].sort().join('-vs-');

export const pairPath = (slugA, slugB) => `/head-to-head/${pairSlug(slugA, slugB)}/`;

/**
 * Every pair of notable players with at least `minSets` career sets against each other.
 * Each pair is stored once, with player `a` before `b` alphabetically by slug. When both
 * players' careers list the matchup with different counts (fetched at different times),
 * the larger count is used: it is the more complete history.
 *
 * @param {{ list: Array, find: (name: string) => any }} index  from buildPlayerIndex()
 * @returns {Array<{ slug: string, a: object, b: object, aWins: number, bWins: number,
 *   sets: number }>}  most sets first
 */
export function h2hPairs(index, { minSets = H2H_MIN_SETS } = {}) {
  const notable = new Set(index.list.filter((p) => p.notable).map((p) => p.slug));
  const pairs = new Map();
  for (const p of index.list) {
    if (!notable.has(p.slug)) continue;
    for (const row of p.career?.h2h ?? []) {
      const o = index.find(row.opponent);
      if (!o || o.slug === p.slug || !notable.has(o.slug)) continue;
      const sets = row.wins + row.losses;
      const slug = pairSlug(p.slug, o.slug);
      if ((pairs.get(slug)?.sets ?? -1) >= sets) continue;
      const pFirst = p.slug < o.slug;
      pairs.set(slug, {
        slug,
        a: pFirst ? p : o,
        b: pFirst ? o : p,
        aWins: pFirst ? row.wins : row.losses,
        bWins: pFirst ? row.losses : row.wins,
        sets,
      });
    }
  }
  return [...pairs.values()]
    .filter((x) => x.sets >= minSets)
    .sort((x, y) => y.sets - x.sets || x.slug.localeCompare(y.slug));
}

/** "Arslan Ash leads Atif 11–9" / "Level at 5–5". */
export function leadText(pair) {
  if (pair.aWins === pair.bWins)
    return `${pair.a.name} and ${pair.b.name} are level at ${pair.aWins}–${pair.bWins}`;
  const [lead, trail, w, l] =
    pair.aWins > pair.bWins
      ? [pair.a, pair.b, pair.aWins, pair.bWins]
      : [pair.b, pair.a, pair.bWins, pair.aWins];
  return `${lead.name} leads ${trail.name} ${w}–${l}`;
}

/** Win rate as a whole percent, or null with no sets. */
export const winRate = (record) =>
  record && record.wins + record.losses > 0
    ? Math.round((100 * record.wins) / (record.wins + record.losses))
    : null;
