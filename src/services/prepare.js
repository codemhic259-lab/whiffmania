/**
 * Pure data preparation shared by the browser (api.js) and the build-time prerenderer.
 * Takes the raw JSON objects and returns the shapes the sections expect.
 */

const time = (v) => new Date(v).getTime() || 0;
const byDateDesc = (key) => (a, b) => time(b[key]) - time(a[key]);
const byDateAsc = (key) => (a, b) => time(a[key]) - time(b[key]);
const sorted = (list, compare) => [...(list ?? [])].sort(compare);

const prepareStandings = (raw) => ({
  ...raw,
  standings: sorted(raw.standings, (a, b) => a.rank - b.rank),
});

export const prepare = {
  meta: (raw) => raw,
  games: (raw) => raw,
  news: (raw) => sorted(raw, byDateDesc('publishedAt')),
  /** Per-game leaderboards: { [gameId]: { standings, cutoffs, … } } */
  rankings: (byGame) =>
    Object.fromEntries(Object.entries(byGame).map(([id, r]) => [id, prepareStandings(r)])),
  showdowns: (raw) => sorted(raw, byDateAsc('startsAt')),
  matches: (raw) => sorted(raw, byDateDesc('playedOn')),
  interviews: (raw) => sorted(raw, byDateDesc('publishedAt')),
  faq: (raw) => raw,
  /** Curated player details (aliases, licensed photos); the index itself is derived. */
  players: (raw) => raw ?? [],
  /** Per-player start.gg data (results, record, head-to-head, characters, socials). */
  playersStartgg: (raw) => (Array.isArray(raw?.players) ? raw.players : []),
  playersStartggLite: (raw) => (Array.isArray(raw?.players) ? raw.players : []),
  /** Whole-career start.gg summaries (only loaded by profile pages: it is the largest file). */
  playersCareers: (raw) => (Array.isArray(raw?.players) ? raw.players : []),
  /** Team leagues: one entry per league, with each region's team and roster. */
  leagues: (raw) => (Array.isArray(raw) ? raw : []),
  /** World finals qualifiers: one entry per event, each player with a sourced route. */
  qualifiers: (raw) => (Array.isArray(raw) ? raw : []),

  /**
   * start.gg brackets override hand-written ones with the same id; the merged list is
   * newest first (by sortDate when present).
   */
  brackets: ({ generated = [], manual = [] }) => {
    const ids = new Set(generated.map((b) => b.id));
    return sorted([...generated, ...manual.filter((b) => !ids.has(b.id))], byDateDesc('sortDate'));
  },
};

/** Names of the datasets a page may need. */
export const DATASETS = Object.keys(prepare);

const LIST_DATASETS = ['news', 'showdowns', 'matches', 'interviews', 'brackets', 'faq'];

/** True when an item belongs to a game (items may list several games). */
export const isForGame = (item, gameId) => [].concat(item?.game ?? []).includes(gameId);

/**
 * Narrow loaded datasets to one game: lists are filtered, and `rankings` becomes that
 * game's single leaderboard (or null). Other keys pass through unchanged.
 */
export function scopeToGame(data, gameId) {
  if (!gameId) return data;
  const out = { ...data };
  for (const key of LIST_DATASETS) {
    if (Array.isArray(data[key])) out[key] = data[key].filter((x) => isForGame(x, gameId));
  }
  if (data.rankings) out.rankings = data.rankings[gameId] ?? null;
  out.game = data.games?.find((g) => g.id === gameId) ?? null;
  return out;
}
