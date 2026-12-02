/**
 * WebMCP: tools for AI agents running in the visitor's browser
 * (https://webmachinelearning.github.io/webmcp/). On page load, when the browser exposes
 * navigator.modelContext, the site registers a read-only "search_whiffmania" tool backed by
 * the same /search-index.json as the /search/ page. Browsers without WebMCP are unaffected.
 */
import { search } from './search.js';

export const SEARCH_TOOL = 'search_whiffmania';
const MAX_RESULTS = 20;

/**
 * @param {{ nav?: Navigator, fetchFn?: (url: string) => Promise<Response>, origin?: string }} [opts]
 * @returns {boolean} whether the tool was registered
 */
export function registerWebMcpTools({
  nav = globalThis.navigator,
  fetchFn = (url) => fetch(url),
  origin = globalThis.location?.origin ?? '',
} = {}) {
  const mc = nav?.modelContext;
  if (typeof mc?.registerTool !== 'function') return false;

  let indexPromise = null;
  const loadIndex = () => {
    indexPromise ??= fetchFn('/search-index.json').then((r) => {
      if (!r.ok) throw new Error(`search index: HTTP ${r.status}`);
      return r.json();
    });
    return indexPromise;
  };

  try {
    mc.registerTool({
      name: SEARCH_TOOL,
      description:
        'Search Whiffmania, a fighting game esports site covering Tekken 8, Street Fighter 6, ' +
        'Fatal Fury: City of the Wolves and Guilty Gear -Strive-. Finds news, blog posts, ' +
        'player profiles, head-to-head records, characters, event guides, brackets, tier ' +
        'lists and power rankings. Returns each match with its title, type, game, URL and ' +
        'a one-line description; open the URL for the full, sourced page.',
      inputSchema: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'What to look for: a player, character, event, game or topic.',
          },
          limit: {
            type: 'integer',
            minimum: 1,
            maximum: MAX_RESULTS,
            description: `How many results to return (default 8, at most ${MAX_RESULTS}).`,
          },
        },
        required: ['query'],
      },
      annotations: { readOnlyHint: true },
      async execute({ query, limit } = {}) {
        const n = Math.min(MAX_RESULTS, Math.max(1, Number.parseInt(limit, 10) || 8));
        const results = search(await loadIndex(), String(query ?? ''), n).map((e) => ({
          title: e.t,
          type: e.k,
          game: e.g ?? null,
          url: new URL(e.u, origin || 'https://whiffmania.com').href,
          description: e.d ?? '',
        }));
        return {
          content: [
            {
              type: 'text',
              text: results.length
                ? JSON.stringify(results)
                : `No Whiffmania pages match "${String(query ?? '')}".`,
            },
          ],
        };
      },
    });
    return true;
  } catch (err) {
    // A browser with a different draft of the API, or the tool already registered.
    console.warn('[webmcp]', err);
    return false;
  }
}
