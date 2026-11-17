/**
 * Pure data preparation shared by the browser (api.js) and the build-time prerenderer.
 * Takes the raw JSON objects and returns the shapes the sections expect.
 */

const time = (v) => new Date(v).getTime() || 0;
const byDateDesc = (key) => (a, b) => time(b[key]) - time(a[key]);
const byDateAsc = (key) => (a, b) => time(a[key]) - time(b[key]);
const sorted = (list, compare) => [...(list ?? [])].sort(compare);

export const prepare = {
  meta: (raw) => raw,
  news: (raw) => sorted(raw, byDateDesc('publishedAt')),
  rankings: (raw) => ({ ...raw, standings: sorted(raw.standings, (a, b) => a.rank - b.rank) }),
  showdowns: (raw) => sorted(raw, byDateAsc('startsAt')),
  matches: (raw) => sorted(raw, byDateDesc('playedOn')),
  interviews: (raw) => sorted(raw, byDateDesc('publishedAt')),
  faq: (raw) => raw,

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
