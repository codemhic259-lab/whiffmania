/**
 * Whole-career start.gg history for every player with a profile on the site.
 *
 * Too slow for a Netlify build (thousands of requests at start.gg's 80/min limit), so it
 * runs from a GitHub Action (.github/workflows/careers.yml) and its output is committed:
 *   data/startgg-cache/<playerId>.json  compact per-player history (only ever grows)
 *   src/data/players.careers.json       the summary the site reads
 *
 * First run per player: backfills every set and result since 2015. Later runs: only what
 * changed since the previous run. Progress is saved after each player, and the script
 * stops cleanly before CAREERS_MAX_MINUTES so a timed-out job never loses work — the next
 * run picks up where it left off.
 *
 * Usage:  STARTGG_TOKEN=... npm run fetch:careers
 *
 * Security: the token is read from the environment only and sent only to api.start.gg.
 */
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gqlPolite, isComplexityError } from './startgg/client.js';
import { fetchBrackets, profiledEntrants } from './startgg/events.js';
import {
  compactSet,
  compactStanding,
  mergeRows,
  serialiseCache,
  summariseCareer,
  titleIndex,
} from './startgg/career.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE_DIR = join(ROOT, 'data', 'startgg-cache');
const CONFIG = join(ROOT, 'src', 'data', 'startgg-events.json');
const GAMES = join(ROOT, 'src', 'data', 'games.json');
const OUT = join(ROOT, 'src', 'data', 'players.careers.json');
const BRACKETS = join(ROOT, 'src', 'data', 'brackets.startgg.json');

const HISTORY_START = Date.UTC(2015, 0, 1) / 1000; // before start.gg (smash.gg) hosted FGC events
const DAY_S = 24 * 60 * 60;
// start.gg rejects recentStandings limits above 20 ("Limit value must be less than or
// equal to 20"). A window that returns the full 20 may be truncated, so it is split and
// re-queried until every window holds fewer.
const STANDINGS_LIMIT = 20;
const STANDINGS_SPLIT_AT = STANDINGS_LIMIT;
// ~50 objects per set with character picks; halved automatically if start.gg objects.
const START_SETS_PER_PAGE = 16;
const MAX_MINUTES = Number(process.env.CAREERS_MAX_MINUTES) || 270;
const CACHE_VERSION = 1;
// Caches written before set rows carried character picks (1) and event ids (2) re-fetch
// their sets once (not their results), then go back to fetching only what changed.
const PICKS_VERSION = 2;

const SETS_QUERY = `
query CareerSets($id: ID!, $page: Int!, $perPage: Int!, $after: Timestamp) {
  player(id: $id) {
    sets(page: $page, perPage: $perPage, filters: { updatedAfter: $after }) {
      pageInfo { totalPages }
      nodes {
        id
        winnerId
        event { id startAt videogame { displayName } }
        slots {
          entrant { id participants { player { id gamerTag } } }
          standing { stats { score { value } } }
        }
        games { selections { entrant { id } character { name } } }
      }
    }
  }
}`;

const STANDINGS_QUERY = `
query CareerStandings($id: ID!, $from: Timestamp!, $to: Timestamp!, $limit: Int!) {
  player(id: $id) {
    recentStandings(limit: $limit, startAt: $from, endAt: $to, onlySinglesEvents: true) {
      placement
      entrant {
        event {
          id
          name
          slug
          numEntrants
          startAt
          isOnline
          videogame { displayName }
          tournament { name }
        }
      }
    }
  }
}`;

const started = Date.now();
const outOfTime = () => Date.now() - started > MAX_MINUTES * 60_000;
const stats = { requests: 0, largestStandingsPage: 0, windowWarning: false };
// Per-player cap on results requests (reset for each player), as a backstop.
const MAX_STANDINGS_REQUESTS = 400;
const budget = { standings: MAX_STANDINGS_REQUESTS };

const cachePath = (playerId) => join(CACHE_DIR, `${playerId}.json`);

async function readJson(path, fallback) {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch {
    return fallback;
  }
}

async function request(token, query, variables) {
  stats.requests += 1;
  return gqlPolite(token, query, variables);
}

/** Every set updated after `after` (null = all), paging and shrinking pages if needed. */
async function fetchSets(token, playerId, after, titles, unmatched) {
  const rows = [];
  let perPage = START_SETS_PER_PAGE;
  let page = 1;
  let totalPages = 1;
  while (page <= totalPages) {
    let data;
    try {
      data = await request(token, SETS_QUERY, { id: playerId, page, perPage, after });
    } catch (err) {
      if (isComplexityError(err) && perPage > 5) {
        // Re-page with a smaller page size from the same position.
        const done = (page - 1) * perPage;
        perPage = Math.ceil(perPage / 2);
        page = Math.floor(done / perPage) + 1;
        continue;
      }
      throw err;
    }
    const sets = data.player?.sets;
    totalPages = sets?.pageInfo?.totalPages ?? 0;
    for (const node of sets?.nodes ?? []) {
      const r = compactSet(node, playerId, titles);
      if (r?.row) rows.push(r.row);
      else if (r?.unmatched) unmatched[r.unmatched] = (unmatched[r.unmatched] ?? 0) + 1;
    }
    page += 1;
  }
  return rows;
}

/** Results between two timestamps, splitting windows that might be truncated. */
async function fetchStandings(token, playerId, from, to, titles, unmatched) {
  const data = await request(token, STANDINGS_QUERY, {
    id: playerId,
    from,
    to,
    limit: STANDINGS_LIMIT,
  });
  const list = data.player?.recentStandings ?? [];
  stats.largestStandingsPage = Math.max(stats.largestStandingsPage, list.length);
  // Safety: only split if start.gg really filters by date. If results fall outside the
  // window, splitting would never shrink them and would flood the API.
  const inWindow = list.every((s) => {
    const at = s?.entrant?.event?.startAt;
    return !Number.isFinite(at) || (at >= from - DAY_S && at <= to + DAY_S);
  });
  if (!inWindow && !stats.windowWarning) {
    stats.windowWarning = true;
    console.warn('[careers] start.gg ignored the date window; older results may be missing.');
  }
  const budgetLeft = budget.standings-- > 0;
  if (list.length >= STANDINGS_SPLIT_AT && inWindow && budgetLeft && to - from > 2 * DAY_S) {
    const mid = Math.floor((from + to) / 2);
    return [
      ...(await fetchStandings(token, playerId, from, mid, titles, unmatched)),
      ...(await fetchStandings(token, playerId, mid + 1, to, titles, unmatched)),
    ];
  }
  const rows = [];
  for (const s of list) {
    const r = compactStanding(s, titles);
    if (r?.row) rows.push(r.row);
    else if (r?.unmatched) unmatched[r.unmatched] = (unmatched[r.unmatched] ?? 0) + 1;
  }
  return rows;
}

/** Yearly windows from `from` to `to`. */
function windows(from, to) {
  const out = [];
  for (let start = from; start < to; start += 365 * DAY_S) {
    out.push([start, Math.min(start + 365 * DAY_S - 1, to)]);
  }
  return out;
}

async function updatePlayer(token, e, titles) {
  const path = cachePath(e.playerId);
  const cache = await readJson(path, null);
  const fresh = !cache || cache.version !== CACHE_VERSION || !cache.complete;
  const now = Math.floor(Date.now() / 1000);
  const unmatched = {};

  // Sets: everything on the first run (or once to add character picks), then only sets
  // updated since the last run.
  const refetchSets = fresh || cache.picks !== PICKS_VERSION;
  const after = refetchSets ? null : cache.cursor;
  const sets = await fetchSets(token, e.playerId, after, titles, unmatched);

  // Results: whole history on the first run, then the last 60 days (late-finishing events).
  const standingsFrom = fresh ? HISTORY_START : Math.max(HISTORY_START, cache.cursor - 60 * DAY_S);
  budget.standings = MAX_STANDINGS_REQUESTS;
  const events = [];
  for (const [from, to] of windows(standingsFrom, now)) {
    events.push(...(await fetchStandings(token, e.playerId, from, to, titles, unmatched)));
  }

  const next = {
    version: CACHE_VERSION,
    playerId: e.playerId,
    key: e.key,
    name: e.name,
    complete: true,
    picks: PICKS_VERSION,
    cursor: now,
    updatedAt: new Date(now * 1000).toISOString(),
    unmatched: fresh ? unmatched : mergeCounts(cache.unmatched, unmatched),
    sets: mergeRows(refetchSets ? [] : cache.sets, sets),
    events: mergeRows(fresh ? [] : cache.events, events),
  };
  await writeFile(path, serialiseCache(next));
  return { next, newSets: sets.length, newEvents: events.length, fresh };
}

const mergeCounts = (a = {}, b = {}) => {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = (out[k] ?? 0) + v;
  return out;
};

/** Rebuild the site summary from every cached player who still has a profile. */
async function writeSummary(titles, notableKeys) {
  const files = (await readdir(CACHE_DIR)).filter((f) => f.endsWith('.json'));
  const players = [];
  const unmatched = {};
  for (const f of files) {
    const c = await readJson(join(CACHE_DIR, f), null);
    if (!c?.complete || !notableKeys.has(c.key)) continue;
    Object.assign(unmatched, mergeCounts(unmatched, c.unmatched));
    players.push({
      key: c.key,
      name: c.name,
      startggPlayerId: c.playerId,
      updatedAt: c.updatedAt,
      // Top-8 lists are rendered from the cache at build time (build/career-html.js).
      ...summariseCareer(c, titles, notableKeys, { highlights: 0 }),
    });
  }
  players.sort((a, b) => a.name.localeCompare(b.name));
  // Titles we don't track, most-played first: a hint for adding names to games.json.
  const otherTitles = Object.entries(unmatched)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 25)
    .map(([name, count]) => ({ name, count }));
  await writeFile(
    OUT,
    `${JSON.stringify({ generatedAt: new Date().toISOString(), players, otherTitles }, null, 2)}\n`,
  );
  return players.length;
}

async function main() {
  const token = process.env.STARTGG_TOKEN?.trim();
  if (!token) {
    console.log('[careers] STARTGG_TOKEN not set — skipping.');
    return;
  }
  await mkdir(CACHE_DIR, { recursive: true });
  const titles = titleIndex(JSON.parse(await readFile(GAMES, 'utf8')));
  const config = JSON.parse(await readFile(CONFIG, 'utf8'));

  // Player identities come from the tracked events' top 8s (same as the build fetch).
  // The fresh brackets are written first so "who has a profile" is decided from the same
  // data the next site build will use (the committed copy can be days old). The file is
  // regenerated by every Netlify build, so the workflow doesn't commit it.
  const { brackets, entrants } = await fetchBrackets(token, config);
  if (brackets.length) await writeFile(BRACKETS, `${JSON.stringify(brackets, null, 2)}\n`);
  const { players, notableKeys } = await profiledEntrants(entrants);
  console.log(`[careers] ${players.length} profiled player(s) with a start.gg identity.`);

  // Players never fetched (or interrupted) first, then the least recently updated.
  const queue = [];
  for (const e of players) {
    const c = await readJson(cachePath(e.playerId), null);
    queue.push({ e, at: c?.complete ? Date.parse(c.updatedAt) || 0 : -1 });
  }
  queue.sort((a, b) => a.at - b.at);

  const errors = [];
  let done = 0;
  for (const { e } of queue) {
    if (outOfTime()) {
      console.log(
        `[careers] Time budget reached; ${queue.length - done} player(s) left for next run.`,
      );
      break;
    }
    try {
      const r = await updatePlayer(token, e, titles);
      console.log(
        `[careers] ✓ ${e.name}: +${r.newSets} sets, +${r.newEvents} results` +
          `${r.fresh ? ' (full history)' : ''} → ${r.next.sets.length} sets, ${r.next.events.length} results`,
      );
    } catch (err) {
      errors.push(`${e.name}: ${err.message}`);
      console.warn(`[careers] ✗ ${e.name}: ${err.message}`);
    }
    done += 1;
  }

  const n = await writeSummary(titles, notableKeys);
  console.log(
    `[careers] Summary: ${n} player(s). ${stats.requests} requests, ` +
      `largest results page ${stats.largestStandingsPage}, ${errors.length} error(s).`,
  );
  if (errors.length && errors.length === queue.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error(`[careers] ${err.message}`);
  process.exitCode = 1;
});
