/**
 * Lists the events in a start.gg tournament (name, slug, state, entrants), to find the
 * slug for src/data/startgg-events.json. start.gg's web pages need a browser, so this
 * asks the API instead.
 *
 * Usage:  STARTGG_TOKEN=... node scripts/startgg-list-events.mjs tournament/<slug>
 * The live-results workflow can run it too (Actions → Live results → Run workflow).
 */
import { gqlPolite } from './startgg/client.js';

const QUERY = `
query TournamentEvents($slug: String!) {
  tournament(slug: $slug) {
    name
    events { name slug state numEntrants startAt videogame { name } }
  }
}`;

const slug = (process.argv[2] ?? '').trim();
const token = process.env.STARTGG_TOKEN?.trim();
if (!/^tournament\/[a-z0-9-]+$/.test(slug)) {
  console.error('Usage: node scripts/startgg-list-events.mjs tournament/<slug>');
  process.exit(1);
}
if (!token) {
  console.error('STARTGG_TOKEN is not set.');
  process.exit(1);
}

const data = await gqlPolite(token, QUERY, { slug });
const t = data?.tournament;
if (!t) {
  console.log(`No tournament found for ${slug}`);
} else {
  console.log(t.name);
  for (const e of t.events ?? []) {
    const date = e.startAt ? new Date(e.startAt * 1000).toISOString().slice(0, 10) : '?';
    console.log(
      `- ${e.name} [${e.videogame?.name ?? '?'}] ${e.state} · ${e.numEntrants ?? 0} entrants · ${date}\n  slug: ${e.slug}`,
    );
  }
}
