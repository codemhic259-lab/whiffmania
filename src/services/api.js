/**
 * Browser data access layer.
 *
 * Sections never import JSON directly; they ask this store for named datasets. Moving to
 * a CMS or REST API means changing the loaders here only. Each dataset is fetched once
 * (memoised) and code-split into its own chunk via dynamic import().
 */
import { prepare } from './prepare.js';

const json = async (loader) => (await loader()).default;

const LOADERS = {
  meta: () => json(() => import('../data/meta.json')),
  news: () => json(() => import('../data/news.json')),
  rankings: () => json(() => import('../data/rankings.json')),
  showdowns: () => json(() => import('../data/showdowns.json')),
  matches: () => json(() => import('../data/matches.json')),
  interviews: () => json(() => import('../data/interviews.json')),
  faq: () => json(() => import('../data/faq.json')),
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
