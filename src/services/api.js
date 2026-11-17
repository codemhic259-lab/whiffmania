/**
 * Data access layer.
 *
 * Every section talks to data only through these functions, so moving from bundled JSON
 * to a CMS or REST API means changing this file alone. Each getter returns a Promise so
 * call sites stay identical once real network requests are involved.
 *
 * JSON is loaded with dynamic import() so each dataset becomes its own cacheable chunk.
 */

const time = (v) => new Date(v).getTime() || 0;
const byDateDesc = (key) => (a, b) => time(b[key]) - time(a[key]);
const byDateAsc = (key) => (a, b) => time(a[key]) - time(b[key]);

const load = async (loader) => (await loader()).default;
const sorted = (list, compare) => [...list].sort(compare);

export const api = {
  getMeta: () => load(() => import('../data/meta.json')),

  getNews: async () =>
    sorted(await load(() => import('../data/news.json')), byDateDesc('publishedAt')),

  getRankings: async () => {
    const data = await load(() => import('../data/rankings.json'));
    return { ...data, standings: sorted(data.standings, (a, b) => a.rank - b.rank) };
  },

  getShowdowns: async () =>
    sorted(await load(() => import('../data/showdowns.json')), byDateAsc('startsAt')),

  getMatches: async () =>
    sorted(await load(() => import('../data/matches.json')), byDateDesc('playedOn')),

  getInterviews: async () =>
    sorted(await load(() => import('../data/interviews.json')), byDateDesc('publishedAt')),

  getBrackets: () => load(() => import('../data/brackets.json')),
};
