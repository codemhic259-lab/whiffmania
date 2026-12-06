/**
 * Pulls data from the start.gg GraphQL API at build time (runs before every Netlify build):
 *   1. Top-cut brackets and standings for each event in src/data/startgg-events.json
 *      → src/data/brackets.startgg.json
 *   2. For every player who has a profile on the site: last 12 months of results, set
 *      record, head-to-head vs other profiled players, characters played, start.gg
 *      country and connected X/Twitch accounts → src/data/players.startgg.json
 *
 * Whole-career history is slower and runs separately (scripts/fetch-careers.mjs).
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
import { gqlPolite } from './startgg/client.js';
import { fetchBrackets, finishedBrackets, profiledEntrants } from './startgg/events.js';
import { summarisePlayer } from './startgg/players.js';

const CONFIG = fileURLToPath(new URL('../src/data/startgg-events.json', import.meta.url));
const BRACKETS_OUT = fileURLToPath(new URL('../src/data/brackets.startgg.json', import.meta.url));
const PLAYERS_OUT = fileURLToPath(new URL('../src/data/players.startgg.json', import.meta.url));
const LITE_OUT = fileURLToPath(new URL('../src/data/players.startgg-lite.json', import.meta.url));

/** What every page needs from start.gg: name, country and set record (flags and cards). */
export const liteOf = (out) => ({
  generatedAt: out.generatedAt,
  players: (out.players ?? []).map(({ key, name, country, record }) => ({
    key,
    name,
    country: country ?? null,
    record: record ?? null,
  })),
});
const YEAR_S = 365 * 24 * 60 * 60;

// start.gg caps each request at 1,000 returned objects, so every query is kept small.
const PLAYER_SETS_PER_PAGE = 35; // record/H2H (~17 objects/set)
const CHAR_SETS_PER_PAGE = 12; // characters (~44 objects/set with games)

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
        event { videogame { id } }
        slots { entrant { id participants { player { id } } } }
        games { selections { entrant { id } character { name } } }
      }
    }
  }
}`;

/** Stage 2: last-12-months data for everyone who has a profile on the site. */
async function fetchPlayers(token, entrants, gameByVideogame) {
  const { players: profiled, notableKeys } = await profiledEntrants(entrants);
  const now = Math.floor(Date.now() / 1000);
  const from = now - YEAR_S;
  const players = [];
  const errors = [];
  for (const e of profiled) {
    try {
      const main = await gqlPolite(
        token,
        PLAYER_QUERY,
        { id: e.playerId, from, to: now, perPage: PLAYER_SETS_PER_PAGE },
        { retries: 1 },
      );
      const chars = await gqlPolite(
        token,
        CHARS_QUERY,
        { id: e.playerId, from, perPage: CHAR_SETS_PER_PAGE },
        { retries: 1 },
      );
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

  // Brackets-only runs that keep the saved player data don't need every event's entrants,
  // so finished events from the previous fetch are reused instead of fetched again.
  const bracketsOnly = process.env.STARTGG_BRACKETS_ONLY === '1' && (await hasSavedPlayers());
  const reuse = bracketsOnly ? finishedBrackets(await savedBrackets(), config) : new Map();
  if (reuse.size) console.log(`[start.gg] Reusing ${reuse.size} finished bracket(s)`);
  const { brackets, entrants, gameByVideogame } = await fetchBrackets(
    token,
    config,
    undefined,
    reuse,
  );
  // Every event failing means start.gg (or the token) is down, not that there's no data:
  // never overwrite good data with an empty file.
  if (config.length > 0 && brackets.length === 0) {
    throw new Error(`all ${config.length} events failed (start.gg down or token invalid)`);
  }
  await writeFile(BRACKETS_OUT, `${JSON.stringify(brackets, null, 2)}\n`);
  console.log(`[start.gg] Wrote ${brackets.length} bracket(s)`);

  // Live-results runs (.github/workflows/live-results.yml) refresh brackets every hour but
  // reuse player data fetched earlier the same day, which takes much longer to fetch.
  if (bracketsOnly) {
    console.log('[start.gg] Brackets only: keeping the saved player data');
    return;
  }
  const { players, errors } = await fetchPlayers(token, entrants, gameByVideogame);
  const out = { generatedAt: new Date().toISOString(), players, errors };
  await writeFile(PLAYERS_OUT, `${JSON.stringify(out, null, 2)}\n`);
  await writeFile(LITE_OUT, `${JSON.stringify(liteOf(out), null, 2)}\n`);
  console.log(`[start.gg] Wrote ${players.length} player profile(s), ${errors.length} error(s)`);
}

/** True when player data from an earlier successful fetch is on disk. */
async function hasSavedPlayers() {
  try {
    const saved = JSON.parse(await readFile(PLAYERS_OUT, 'utf8'));
    return Boolean(saved.generatedAt) && saved.players?.length > 0;
  } catch {
    return false;
  }
}

/** Brackets from the previous fetch, or [] when there are none. */
async function savedBrackets() {
  try {
    return JSON.parse(await readFile(BRACKETS_OUT, 'utf8'));
  } catch {
    return [];
  }
}

/** True when the data files already hold brackets from an earlier successful fetch. */
async function hasSavedData() {
  try {
    const brackets = JSON.parse(await readFile(BRACKETS_OUT, 'utf8'));
    return Array.isArray(brackets) && brackets.length > 0;
  } catch {
    return false;
  }
}

// A start.gg outage, rate limit or timeout shouldn't block a deploy when we have earlier
// data to build with. With no saved data, fail instead: a failed build leaves the current
// live version up, which is better than deploying a site with empty brackets and profiles.
main().catch(async (err) => {
  if (process.env.STARTGG_STRICT !== '1' && (await hasSavedData())) {
    console.warn(`[start.gg] Fetch failed, building with the saved data: ${err.message}`);
    return;
  }
  console.error(
    `[start.gg] Fetch failed and there is no saved data to fall back on: ${err.message}`,
  );
  process.exitCode = 1;
});
