/**
 * Stage 1 of the start.gg fetch: top-cut brackets for the tracked events, plus the
 * start.gg identities of every top-8 player (used to find each player's data).
 */
import { DELAY_BETWEEN_REQUESTS_MS, gql, sleep } from './client.js';
import { entrantPlayers } from './players.js';
import { toBracket } from './transform.js';

const SLUG_PATTERN = /^tournament\/[a-z0-9-]+\/event\/[a-z0-9-]+$/;
// start.gg caps each request at 1,000 returned objects: final phase only (~12 objects/set).
const SETS_PER_PAGE = 40;

const EVENT_QUERY = `
query EventInfo($slug: String!) {
  event(slug: $slug) {
    id
    name
    startAt
    numEntrants
    videogame { id }
    tournament { name city countryCode }
    standings(query: { page: 1, perPage: 8 }) {
      nodes {
        placement
        entrant {
          name
          participants {
            player { id gamerTag prefix }
            user {
              slug
              location { country }
              authorizations(types: [TWITTER, TWITCH]) { type externalUsername }
            }
          }
        }
      }
    }
    phases { id phaseOrder isExhibition }
  }
}`;

const SETS_QUERY = `
query FinalPhaseSets($slug: String!, $phaseId: ID!, $perPage: Int!) {
  event(slug: $slug) {
    sets(page: 1, perPage: $perPage, sortType: RECENT, filters: { phaseIds: [$phaseId] }) {
      nodes {
        id
        round
        fullRoundText
        slots { entrant { name } standing { stats { score { value } } } }
      }
    }
  }
}`;

/** The top cut is the last non-exhibition phase of the event. */
function finalPhaseId(phases) {
  const real = (phases ?? []).filter((p) => p && !p.isExhibition);
  if (!real.length) return null;
  return real.reduce((a, b) => ((b.phaseOrder ?? 0) > (a.phaseOrder ?? 0) ? b : a)).id;
}

async function fetchEvent(token, slug) {
  const { event } = await gql(token, EVENT_QUERY, { slug });
  if (!event) return event;

  const phaseId = finalPhaseId(event.phases);
  if (!phaseId || !event.standings?.nodes?.length) return { ...event, sets: { nodes: [] } };

  await sleep(DELAY_BETWEEN_REQUESTS_MS);
  const data = await gql(token, SETS_QUERY, { slug, phaseId, perPage: SETS_PER_PAGE });
  return { ...event, sets: data.event?.sets ?? { nodes: [] } };
}

/**
 * Fetch every configured event (each isolated: one failure never blocks the rest).
 * @returns {Promise<{ brackets: Array, entrants: Array, gameByVideogame: Map<string, string> }>}
 */
export async function fetchBrackets(token, config) {
  const brackets = [];
  const entrants = [];
  const gameByVideogame = new Map();
  for (const [i, entry] of config.entries()) {
    if (!entry?.id || !SLUG_PATTERN.test(entry?.slug ?? '')) {
      console.warn(`[start.gg] Skipping invalid config entry: ${JSON.stringify(entry)}`);
      continue;
    }
    if (i > 0) await sleep(DELAY_BETWEEN_REQUESTS_MS);
    try {
      const event = await fetchEvent(token, entry.slug);
      if (event?.videogame?.id && entry.game) {
        gameByVideogame.set(String(event.videogame.id), entry.game);
      }
      entrants.push(...entrantPlayers(event, entry));
      const bracket = toBracket(event, entry);
      if (!bracket.placements.length) {
        // Not started yet (e.g. a future qualifier): don't show an empty card.
        console.log(`[start.gg] – ${entry.slug}: no standings yet, skipped`);
        continue;
      }
      brackets.push(bracket);
      console.log(`[start.gg] ✓ ${entry.slug}`);
    } catch (err) {
      console.warn(`[start.gg] ✗ ${entry.slug}: ${err.message}`);
    }
  }
  return { brackets, entrants, gameByVideogame };
}

/**
 * One start.gg identity per player who has a profile on the site (first seen wins).
 * Which players have profiles is decided by the same rules the site uses.
 */
export async function profiledEntrants(entrants) {
  const { loadBuildData } = await import('../../build/data.js');
  const { buildPlayerIndex, notablePlayers } = await import('../../src/lib/players.js');
  const notableKeys = new Set(notablePlayers(buildPlayerIndex(loadBuildData())).map((p) => p.key));
  const byKey = new Map();
  for (const e of entrants) {
    if (notableKeys.has(e.key) && !byKey.has(e.key)) byKey.set(e.key, e);
  }
  return { players: [...byKey.values()], notableKeys };
}
