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

/**
 * Pairs need at least this many sets to be offered to search engines (sitemap, index).
 * Smaller ones stay on the site for readers but are noindex: in Dec 2026 they were over
 * half the sitemap and Google left most of them "Discovered - currently not indexed".
 */
export const H2H_INDEX_MIN_SETS = 10;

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

/**
 * Year-by-year history and character picks for every head-to-head pair, from the
 * committed per-player start.gg histories (data/startgg-cache). Each side's history is
 * read separately; the side with more sets against the other is used, like h2hPairs()
 * does with the career summaries, so the totals agree.
 *
 * @param {Array<{playerId: string, sets: Array}>} caches  per-player histories
 *   (sets: [setId, gameShort, won (1/0), opponentName, year, picks?])
 * @param {{ find: (name: string) => any }} index  from buildPlayerIndex()
 * @param {Array} pairs  from h2hPairs()
 * @returns {Map<string, { sets: number, years: Array<{year: number, game: string,
 *   aWins: number, bWins: number}>, meetings: Array<{tournament: string, date: string,
 *   url: string|null, game: string, aWins: number, bWins: number}>, picks: { a: Array<{name: string, games: number}>,
 *   b: Array<{name: string, games: number}> } }>}  keyed by pair slug. `meetings` lists
 *   the events they met at, newest first, for sets whose row names its event (rows
 *   fetched since event ids were added); sets without one only count in `years`.
 */
export function pairHistories(caches, index, pairs) {
  const wanted = new Map(pairs.map((p) => [p.slug, p]));
  const bySlug = new Map();
  for (const p of pairs) for (const x of [p.a, p.b]) bySlug.set(x.slug, x);
  const cacheOf = new Map(caches.map((c) => [String(c.playerId), c]));
  const found = new Map();
  const find = (name) => {
    if (!found.has(name)) found.set(name, index.find(name)?.slug ?? null);
    return found.get(name);
  };

  // side[pairSlug][playerSlug] = that player's own record of the matchup
  const sides = new Map();
  for (const player of bySlug.values()) {
    const cache = cacheOf.get(String(player.career?.startggPlayerId ?? ''));
    if (!cache) continue;
    for (const [, game, won, opp, year, picks, eventId] of cache.sets ?? []) {
      const oSlug = opp ? find(opp) : null;
      if (!oSlug || oSlug === player.slug) continue;
      const slug = pairSlug(player.slug, oSlug);
      if (!wanted.has(slug)) continue;
      if (!sides.has(slug)) sides.set(slug, new Map());
      const mine = sides.get(slug);
      if (!mine.has(player.slug))
        mine.set(player.slug, { sets: [], picks: new Map(), events: cache.events ?? [] });
      const side = mine.get(player.slug);
      side.sets.push({ game, won: Boolean(won), year: year ?? null, eventId: eventId ?? null });
      for (const [name, n] of picks ?? []) side.picks.set(name, (side.picks.get(name) ?? 0) + n);
    }
  }

  const out = new Map();
  for (const [slug, mine] of sides) {
    const pair = wanted.get(slug);
    const [ownerSlug, owner] = [...mine].sort((x, y) => y[1].sets.length - x[1].sets.length)[0];
    const ownerIsA = ownerSlug === pair.a.slug;
    const rows = new Map();
    for (const s of owner.sets) {
      const key = `${s.year}|${s.game}`;
      const row = rows.get(key) ?? { year: s.year, game: s.game, aWins: 0, bWins: 0 };
      if (s.won === ownerIsA) row.aWins += 1;
      else row.bWins += 1;
      rows.set(key, row);
    }
    const eventRows = new Map(owner.events.map((e) => [String(e[0]), e]));
    const meetings = new Map();
    for (const s of owner.sets) {
      const e = s.eventId ? eventRows.get(s.eventId) : null;
      if (!e) continue;
      const m = meetings.get(s.eventId) ?? {
        tournament: e[6],
        date: e[4],
        url: e[7] ? `https://www.start.gg/${e[7]}` : null,
        game: s.game,
        aWins: 0,
        bWins: 0,
      };
      if (s.won === ownerIsA) m.aWins += 1;
      else m.bWins += 1;
      meetings.set(s.eventId, m);
    }
    const top = (side) =>
      side
        ? [...side.picks]
            .map(([name, games]) => ({ name, games }))
            .sort((x, y) => y.games - x.games || x.name.localeCompare(y.name))
            .slice(0, 3)
        : [];
    out.set(slug, {
      sets: owner.sets.length,
      years: [...rows.values()].sort(
        (x, y) => (y.year ?? 0) - (x.year ?? 0) || x.game.localeCompare(y.game),
      ),
      meetings: [...meetings.values()].sort(
        (x, y) =>
          String(y.date ?? '').localeCompare(String(x.date ?? '')) ||
          x.tournament.localeCompare(y.tournament),
      ),
      picks: { a: top(mine.get(pair.a.slug)), b: top(mine.get(pair.b.slug)) },
    });
  }
  return out;
}
