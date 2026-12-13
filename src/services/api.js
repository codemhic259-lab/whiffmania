/**
 * Browser data access layer.
 *
 * Sections never import JSON directly; they ask this store for named datasets. Moving to
 * a CMS or REST API means changing the loaders here only. Each dataset is fetched once
 * (memoised) and code-split into its own chunk via dynamic import().
 */
import { prepare } from './prepare.js';

const json = async (loader) => (await loader()).default;

// One leaderboard file per game: src/data/rankings/<game-id>.json
const RANKING_FILES = import.meta.glob('../data/rankings/*.json');

async function loadRankings() {
  const entries = await Promise.all(
    Object.entries(RANKING_FILES).map(async ([path, loader]) => [
      path.split('/').pop().replace('.json', ''),
      await json(loader),
    ]),
  );
  return Object.fromEntries(entries);
}

const LOADERS = {
  meta: () => json(() => import('../data/meta.json')),
  games: () => json(() => import('../data/games.json')),
  news: () => json(() => import('../data/news.json')),
  rankings: loadRankings,
  showdowns: () => json(() => import('../data/showdowns.json')),
  matches: () => json(() => import('../data/matches.json')),
  interviews: () => json(() => import('../data/interviews.json')),
  faq: () => json(() => import('../data/faq.json')),
  players: () => json(() => import('../data/players.json')),
  playersStartgg: () => json(() => import('../data/players.startgg.json')),
  // Name, country and set record only: enough for flags and cards on every page.
  playersStartggLite: () => json(() => import('../data/players.startgg-lite.json')),
  playersCareers: () => json(() => import('../data/players.careers.json')),
  // Team league rosters (Street Fighter League): roster players get profiles.
  leagues: () => json(() => import('../data/leagues.json')),
  // World finals qualifiers (Capcom Cup 13): qualified players get profiles.
  qualifiers: () => json(() => import('../data/qualifiers.json')),
  brackets: async () => ({
    generated: await json(() => import('../data/brackets.startgg.json')),
    manual: await json(() => import('../data/brackets.json')),
  }),
};

const cache = new Map();

/** Load one dataset (memoised). */
export function load(name) {
  if (!LOADERS[name]) return Promise.reject(new Error(`Unknown dataset: ${name}`));
  if (!cache.has(name)) cache.set(name, LOADERS[name]().then(prepare[name]));
  return cache.get(name);
}

/** Load several datasets into an object keyed by name. */
export async function loadAll(names) {
  const values = await Promise.all(names.map(load));
  return Object.fromEntries(names.map((n, i) => [n, values[i]]));
}
