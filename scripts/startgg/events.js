/**
 * Stage 1 of the start.gg fetch: top-cut brackets for the tracked events, plus the
 * start.gg identities of the top IDENTITY_PLACES players of each event (used to find each
 * profiled player's own data). Looking past the top 8 matters: leaderboard regulars who
 * didn't make a tracked top 8 would otherwise never be matched.
 */
import { DELAY_BETWEEN_REQUESTS_MS, gql, sleep } from './client.js';
import { entrantPlayers } from './players.js';
import { readdirSync, readFileSync } from 'node:fs';
import { displayNames, toBracket } from './transform.js';

const DATA = new URL('../../src/data/', import.meta.url);
const readJson = (path) => JSON.parse(readFileSync(new URL(path, DATA), 'utf8'));

/**
 * Player names as the site spells them: curated profiles (with aliases) first, then every
 * name on the points-race leaderboards.
 */
export function siteDisplayNames() {
  const known = [...readJson('players.json')];
  for (const file of readdirSync(new URL('rankings/', DATA))) {
    if (!file.endsWith('.json')) continue;
    for (const s of readJson(`rankings/${file}`).standings ?? []) known.push(s.player);
  }
  return displayNames(known);
}

const SLUG_PATTERN = /^tournament\/[a-z0-9-]+\/event\/[a-z0-9-]+$/;
// start.gg caps each request at 1,000 returned objects: final phase only (~12 objects/set).
const SETS_PER_PAGE = 40;
// Identities from this many places per event (~8 objects each, so 64 stays under 1,000).
const IDENTITY_PLACES = 64;

const EVENT_QUERY = `
query EventInfo($slug: String!) {
  event(slug: $slug) {
    id
    name
    state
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

const IDENTITY_QUERY = `
query EventEntrants($slug: String!, $perPage: Int!) {
  event(slug: $slug) {
    standings(query: { page: 1, perPage: $perPage }) {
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
        winnerId
        slots { entrant { name } standing { stats { score { value } } } }
      }
    }
  }
}`;

// Every finished set of an event being played (or played in the last few days), pools
// included, newest first: the live blog's latest results and its streamed matches.
const DONE_SETS_QUERY = `
query DoneSets($slug: String!, $page: Int!, $perPage: Int!) {
  event(slug: $slug) {
    sets(page: $page, perPage: $perPage, sortType: RECENT, filters: { state: [3] }) {
      nodes {
        id
        round
        fullRoundText
        winnerId
        stream { streamName }
        phaseGroup { displayIdentifier phase { name } }
        slots { entrant { name initialSeedNum } standing { stats { score { value } } } }
      }
    }
  }
}`;
const DONE_SETS_PER_PAGE = 30; // ~20 objects a set: 50 came to 1,001, over the cap
const DONE_SETS_MAX_PAGES = 12;
// Events that started this recently keep their streamed matches on the live blog.
const LIVE_WINDOW_S = 4 * 24 * 60 * 60;

async function doneSets(token, slug) {
  const all = [];
  for (let page = 1; page <= DONE_SETS_MAX_PAGES; page++) {
    await sleep(DELAY_BETWEEN_REQUESTS_MS);
    const data = await gql(token, DONE_SETS_QUERY, { slug, page, perPage: DONE_SETS_PER_PAGE });
    const nodes = data.event?.sets?.nodes ?? [];
    all.push(...nodes);
    if (nodes.length < DONE_SETS_PER_PAGE) break;
  }
  return all;
}

/** The top cut is the last non-exhibition phase of the event. */
function finalPhaseId(phases) {
  const real = (phases ?? []).filter((p) => p && !p.isExhibition);
  if (!real.length) return null;
  return real.reduce((a, b) => ((b.phaseOrder ?? 0) > (a.phaseOrder ?? 0) ? b : a)).id;
}

async function fetchEvent(token, slug) {
  const { event } = await gql(token, EVENT_QUERY, { slug });
  if (!event) return event;

  const live =
    event.state === 'ACTIVE' ||
    (Number.isFinite(event.startAt) && Date.now() / 1000 - event.startAt < LIVE_WINDOW_S);
  const done = live ? { nodes: await doneSets(token, slug) } : undefined;
  if (event.state === 'ACTIVE') return { ...event, sets: { nodes: [] }, doneSets: done };

  const phaseId = finalPhaseId(event.phases);
  if (!phaseId || !event.standings?.nodes?.length) {
    return { ...event, sets: { nodes: [] }, doneSets: done };
  }

  await sleep(DELAY_BETWEEN_REQUESTS_MS);
  const data = await gql(token, SETS_QUERY, { slug, phaseId, perPage: SETS_PER_PAGE });
  return { ...event, sets: data.event?.sets ?? { nodes: [] }, doneSets: done };
}

/** Identities from an event's top IDENTITY_PLACES (falls back to its top 8). */
async function eventIdentities(token, event, entry) {
  if (!event?.standings?.nodes?.length) return [];
  try {
    await sleep(DELAY_BETWEEN_REQUESTS_MS);
    const data = await gql(token, IDENTITY_QUERY, { slug: entry.slug, perPage: IDENTITY_PLACES });
    const nodes = data.event?.standings?.nodes;
    if (nodes?.length) return entrantPlayers({ ...event, standings: { nodes } }, entry);
  } catch (err) {
    console.warn(`[start.gg] identities for ${entry.slug}: ${err.message} (using top 8)`);
  }
  return entrantPlayers(event, entry);
}

/**
 * Fetch every configured event (each isolated: one failure never blocks the rest).
 * @returns {Promise<{ brackets: Array, entrants: Array, gameByVideogame: Map<string, string> }>}
 */
/** Days after its start date that a finished event's bracket is treated as final. */
export const FINAL_AFTER_DAYS = 7;

/**
 * Brackets from an earlier fetch that can be reused as they are: finished (not in progress,
 * with standings), started at least FINAL_AFTER_DAYS ago, and still configured the same way.
 * Saves re-fetching dozens of old events on every deploy.
 */
export function finishedBrackets(previous, config, now = new Date()) {
  const reuse = new Map();
  if (!Array.isArray(previous)) return reuse;
  const byId = new Map(previous.filter((b) => b?.id).map((b) => [b.id, b]));
  const cutoff = now.getTime() - FINAL_AFTER_DAYS * 24 * 60 * 60 * 1000;
  for (const entry of config) {
    const b = byId.get(entry?.id);
    if (!b || b.inProgress || !b.placements?.length || !b.sortDate) continue;
    if (Date.parse(b.sortDate) > cutoff) continue;
    if (b.source?.url !== `https://www.start.gg/${entry.slug}`) continue;
    if (b.game !== entry.game || b.tier !== entry.tier) continue;
    if (entry.name && b.event !== entry.name) continue;
    reuse.set(entry.id, b);
  }
  return reuse;
}

export async function fetchBrackets(
  token,
  config,
  display = siteDisplayNames(),
  reuse = new Map(),
) {
  const brackets = [];
  const entrants = [];
  const gameByVideogame = new Map();
  for (const [i, entry] of config.entries()) {
    if (!entry?.id || !SLUG_PATTERN.test(entry?.slug ?? '')) {
      console.warn(`[start.gg] Skipping invalid config entry: ${JSON.stringify(entry)}`);
      continue;
    }
    if (reuse.has(entry.id)) {
      brackets.push(reuse.get(entry.id));
      console.log(`[start.gg] = ${entry.slug} (finished, reused)`);
      continue;
    }
    if (i > 0) await sleep(DELAY_BETWEEN_REQUESTS_MS);
    try {
      const event = await fetchEvent(token, entry.slug);
      if (event?.videogame?.id && entry.game) {
        gameByVideogame.set(String(event.videogame.id), entry.game);
      }
      entrants.push(...(await eventIdentities(token, event, entry)));
      const bracket = toBracket(event, entry, display);
      if (!bracket.placements.length && !bracket.recent?.length) {
        // Not started yet (e.g. a future qualifier): don't show an empty card.
        console.log(`[start.gg] – ${entry.slug}: no standings yet, skipped`);
        continue;
      }
      brackets.push(bracket);
      console.log(`[start.gg] ✓ ${entry.slug}${bracket.inProgress ? ' (in progress)' : ''}`);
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
  const index = buildPlayerIndex(loadBuildData());
  const notableKeys = new Set(notablePlayers(index).map((p) => p.key));
  return { players: matchProfiled(entrants, index), notableKeys };
}

/**
 * Match start.gg entrants to profiled players (pure, unit-tested). An entrant only counts
 * if the event's game is one the site has for that player, so a different player with
 * the same tag in another game is never linked. Better placings win when a player shows
 * up in several events.
 */
export function matchProfiled(entrants, index) {
  const byKey = new Map();
  const ranked = [...entrants].sort((a, b) => (a.placement ?? 999) - (b.placement ?? 999));
  for (const e of ranked) {
    const p = index.find(e.name);
    if (!p?.notable || byKey.has(p.key)) continue;
    if (e.game && p.games.length && !p.games.includes(e.game)) continue;
    byKey.set(p.key, { ...e, key: p.key });
  }
  return [...byKey.values()];
}
