/**
 * Pulls top-cut brackets and standings from the start.gg GraphQL API and writes them to
 * src/data/brackets.startgg.json, which the site merges with the hand-written brackets.
 *
 * Usage:  STARTGG_TOKEN=... npm run fetch:startgg   (or put the token in a local .env)
 * Config: src/data/startgg-events.json  →  [{ "id": "...", "slug": "tournament/x/event/y", "tier": "Master" }]
 *
 * Security: the token is read from the environment only, is sent only to api.start.gg
 * over https, and is never written to disk or into the client bundle. Without a token the
 * script exits successfully so builds never fail because of it.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { toBracket } from './startgg/transform.js';

const API = 'https://api.start.gg/gql/alpha';
const CONFIG = fileURLToPath(new URL('../src/data/startgg-events.json', import.meta.url));
const OUTPUT = fileURLToPath(new URL('../src/data/brackets.startgg.json', import.meta.url));
const REQUEST_TIMEOUT_MS = 15_000;
const DELAY_BETWEEN_REQUESTS_MS = 1_000; // stay well inside start.gg's rate limit
const SLUG_PATTERN = /^tournament\/[a-z0-9-]+\/event\/[a-z0-9-]+$/;

// start.gg caps each request at 1,000 returned objects, so an event is fetched in two
// small requests: (1) metadata, top 8 and phases; (2) sets of the final phase only.
const SETS_PER_PAGE = 40; // final phase only; well under the object cap (~12 objects/set)

const EVENT_QUERY = `
query EventInfo($slug: String!) {
  event(slug: $slug) {
    id
    name
    startAt
    numEntrants
    tournament { name city countryCode }
    standings(query: { page: 1, perPage: 8 }) {
      nodes { placement entrant { name } }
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
  return body.data?.event;
}

/** The top cut is the last non-exhibition phase of the event. */
function finalPhaseId(phases) {
  const real = (phases ?? []).filter((p) => p && !p.isExhibition);
  if (!real.length) return null;
  return real.reduce((a, b) => ((b.phaseOrder ?? 0) > (a.phaseOrder ?? 0) ? b : a)).id;
}

async function fetchEvent(token, slug) {
  const event = await gql(token, EVENT_QUERY, { slug });
  if (!event) return event;

  const phaseId = finalPhaseId(event.phases);
  if (!phaseId || !event.standings?.nodes?.length) return { ...event, sets: { nodes: [] } };

  await sleep(DELAY_BETWEEN_REQUESTS_MS);
  const setsData = await gql(token, SETS_QUERY, { slug, phaseId, perPage: SETS_PER_PAGE });
  return { ...event, sets: setsData?.sets ?? { nodes: [] } };
}

async function main() {
  const token = process.env.STARTGG_TOKEN?.trim();
  if (!token) {
    console.log('[start.gg] STARTGG_TOKEN not set — skipping (existing data kept).');
    return;
  }

  const config = JSON.parse(await readFile(CONFIG, 'utf8'));
  if (!Array.isArray(config)) throw new Error('startgg-events.json must be an array');

  const brackets = [];
  for (const [i, entry] of config.entries()) {
    if (!entry?.id || !SLUG_PATTERN.test(entry?.slug ?? '')) {
      console.warn(`[start.gg] Skipping invalid config entry: ${JSON.stringify(entry)}`);
      continue;
    }
    if (i > 0) await sleep(DELAY_BETWEEN_REQUESTS_MS);
    try {
      const event = await fetchEvent(token, entry.slug);
      const bracket = toBracket(event, entry);
      if (!bracket.placements.length) {
        // Not started yet (e.g. a future qualifier): don't show an empty card.
        console.log(`[start.gg] – ${entry.slug}: no standings yet, skipped`);
        continue;
      }
      brackets.push(bracket);
      console.log(`[start.gg] ✓ ${entry.slug}`);
    } catch (err) {
      // One bad event shouldn't block the others or the build.
      console.warn(`[start.gg] ✗ ${entry.slug}: ${err.message}`);
    }
  }

  await writeFile(OUTPUT, `${JSON.stringify(brackets, null, 2)}\n`);
  console.log(`[start.gg] Wrote ${brackets.length} bracket(s) to src/data/brackets.startgg.json`);
}

main().catch((err) => {
  console.error(`[start.gg] ${err.message}`);
  process.exitCode = 1;
});
