/**
 * Pulls data from the start.gg GraphQL API at build time:
 *   1. Top-cut brackets and standings for each event in src/data/startgg-events.json
 *      → src/data/brackets.startgg.json
 *   2. For every player who has a profile on the site: last 12 months of results, set
 *      record, head-to-head vs other profiled players, characters played, start.gg
 *      country and connected X/Twitch accounts → src/data/players.startgg.json
 *
 * Usage:  STARTGG_TOKEN=... npm run fetch:startgg   (or put the token in a local .env)
 *
 * Security: the token is read from the environment only, is sent only to api.start.gg
 * over https, and is never written to disk or into the client bundle. Without a token the
 * script exits successfully so builds never fail because of it. Every request is isolated:
 * one failing event or player never blocks the rest.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { toBracket } from './startgg/transform.js';
import { entrantPlayers, summarisePlayer } from './startgg/players.js';

const API = 'https://api.start.gg/gql/alpha';
const CONFIG = fileURLToPath(new URL('../src/data/startgg-events.json', import.meta.url));
const BRACKETS_OUT = fileURLToPath(new URL('../src/data/brackets.startgg.json', import.meta.url));
const PLAYERS_OUT = fileURLToPath(new URL('../src/data/players.startgg.json', import.meta.url));
const REQUEST_TIMEOUT_MS = 15_000;
const DELAY_BETWEEN_REQUESTS_MS = 900; // ~66 requests/min, inside start.gg's 80/min limit
const SLUG_PATTERN = /^tournament\/[a-z0-9-]+\/event\/[a-z0-9-]+$/;
const YEAR_S = 365 * 24 * 60 * 60;

// start.gg caps each request at 1,000 returned objects, so every query is kept small.
const SETS_PER_PAGE = 40; // bracket: final phase only (~12 objects/set)
const PLAYER_SETS_PER_PAGE = 35; // record/H2H (~17 objects/set)
const CHAR_SETS_PER_PAGE = 12; // characters (~44 objects/set with games)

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

const PLAYER_QUERY = `
query PlayerData($id: ID!, $from: Timestamp!, $to: Timestamp!, $perPage: Int!) {
  player(id: $id) {
    id
    recentStandings(limit: 20, startAt: $from, endAt: $to, onlySinglesEvents: true) {
      placement
      entrant {
        event {
          name
          slug
          numEntrants
          startAt
          isOnline
          videogame { id }
          tournament { name }
        }
      }
    }
    sets(page: 1, perPage: $perPage, filters: { updatedAfter: $from }) {
      nodes {
        id
        winnerId
        event { videogame { id } }
        slots {
          entrant { id participants { player { id gamerTag } } }
          standing { stats { score { value } } }
        }
      }
    }
  }
}`;

const CHARS_QUERY = `
query PlayerCharacters($id: ID!, $from: Timestamp!, $perPage: Int!) {
  player(id: $id) {
    sets(page: 1, perPage: $perPage, filters: { updatedAfter: $from }) {
      nodes {
        slots { entrant { id participants { player { id } } } }
        games { selections { entrant { id } character { name } } }
      }
    }
  }
}`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function gql(token, query, variables) {
  const response = await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = await response.json();
  if (body.errors?.length) {
    throw new Error(`start.gg error: ${body.errors.map((e) => e.message).join('; ')}`);
  }
  return body.data ?? {};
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

  const phaseId = finalPhaseId(event.phases);
  if (!phaseId || !event.standings?.nodes?.length) return { ...event, sets: { nodes: [] } };

  await sleep(DELAY_BETWEEN_REQUESTS_MS);
  const data = await gql(token, SETS_QUERY, { slug, phaseId, perPage: SETS_PER_PAGE });
  return { ...event, sets: data.event?.sets ?? { nodes: [] } };
}

/** Stage 1: brackets, plus the start.gg identities of every top-8 player. */
async function fetchBrackets(token, config) {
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

/** Stage 2: per-player data for everyone who has a profile on the site. */
async function fetchPlayers(token, entrants, gameByVideogame) {
  // Which players have profiles is decided by the same rules the site uses.
  const { loadBuildData } = await import('../build/data.js');
  const { buildPlayerIndex, notablePlayers } = await import('../src/lib/players.js');
  const notable = notablePlayers(buildPlayerIndex(loadBuildData()));
  const notableKeys = new Set(notable.map((p) => p.key));

  // One start.gg identity per profiled player (first seen wins).
  const byKey = new Map();
  for (const e of entrants) {
    if (notableKeys.has(e.key) && !byKey.has(e.key)) byKey.set(e.key, e);
  }

  const now = Math.floor(Date.now() / 1000);
  const from = now - YEAR_S;
  const players = [];
  const errors = [];
  for (const e of byKey.values()) {
    try {
      await sleep(DELAY_BETWEEN_REQUESTS_MS);
      const main = await gql(token, PLAYER_QUERY, {
        id: e.playerId,
        from,
        to: now,
        perPage: PLAYER_SETS_PER_PAGE,
      });
      await sleep(DELAY_BETWEEN_REQUESTS_MS);
      const chars = await gql(token, CHARS_QUERY, {
        id: e.playerId,
        from,
        perPage: CHAR_SETS_PER_PAGE,
      });
      const summary = summarisePlayer({
        playerId: e.playerId,
        standings: main.player?.recentStandings ?? [],
        sets: main.player?.sets?.nodes ?? [],
        charSets: chars.player?.sets?.nodes ?? [],
        gameByVideogame,
        notableKeys,
      });
      players.push({
        key: e.key,
        name: e.name,
        startggPlayerId: e.playerId,
        profileUrl: e.userSlug ? `https://www.start.gg/${e.userSlug}` : null,
        country: e.country,
        socials: e.socials,
        since: new Date(from * 1000).toISOString().slice(0, 10),
        ...summary,
      });
      console.log(`[start.gg] ✓ player ${e.name}`);
    } catch (err) {
      errors.push(`${e.name}: ${err.message}`);
      console.warn(`[start.gg] ✗ player ${e.name}: ${err.message}`);
    }
  }
  return { players, errors };
}

async function main() {
  const token = process.env.STARTGG_TOKEN?.trim();
  if (!token) {
    console.log('[start.gg] STARTGG_TOKEN not set — skipping (existing data kept).');
    return;
  }

  const config = JSON.parse(await readFile(CONFIG, 'utf8'));
  if (!Array.isArray(config)) throw new Error('startgg-events.json must be an array');

  const { brackets, entrants, gameByVideogame } = await fetchBrackets(token, config);
  await writeFile(BRACKETS_OUT, `${JSON.stringify(brackets, null, 2)}\n`);
  console.log(`[start.gg] Wrote ${brackets.length} bracket(s)`);

  const { players, errors } = await fetchPlayers(token, entrants, gameByVideogame);
  const out = { generatedAt: new Date().toISOString(), players, errors };
  await writeFile(PLAYERS_OUT, `${JSON.stringify(out, null, 2)}\n`);
  console.log(`[start.gg] Wrote ${players.length} player profile(s), ${errors.length} error(s)`);
}

main().catch((err) => {
  console.error(`[start.gg] ${err.message}`);
  process.exitCode = 1;
});
