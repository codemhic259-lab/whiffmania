/**
 * Lists the events in start.gg tournaments (name, slug, state, entrants), to find slugs
 * for src/data/startgg-events.json. start.gg's web pages need a browser, so this asks the
 * API instead.
 *
 * Usage:  STARTGG_TOKEN=... node scripts/startgg-list-events.mjs tournament/<slug> [more…]
 * Several slugs may also be given space-separated in one argument. The live-results
 * workflow can run it too (Actions → Live results → Run workflow).
 */
import { gqlPolite } from './startgg/client.js';

const QUERY = `
query TournamentEvents($slug: String!) {
  tournament(slug: $slug) {
    name
    events { name slug state numEntrants startAt videogame { name } }
  }
}`;

const slugs = process.argv
  .slice(2)
  .flatMap((a) => a.split(/\s+/))
  .filter(Boolean);
const token = process.env.STARTGG_TOKEN?.trim();
if (!slugs.length || !slugs.every((s) => /^tournament\/[a-z0-9-]+$/.test(s))) {
  console.error('Usage: node scripts/startgg-list-events.mjs tournament/<slug> [more…]');
  process.exit(1);
}
if (!token) {
  console.error('STARTGG_TOKEN is not set.');
  process.exit(1);
}

for (const slug of slugs) {
  const data = await gqlPolite(token, QUERY, { slug }).catch((err) => ({ error: err.message }));
  const t = data?.tournament;
  if (!t) {
    console.log(`\n${slug}: not found${data?.error ? ` (${data.error})` : ''}`);
    continue;
  }
  console.log(`\n${t.name} (${slug})`);
  for (const e of t.events ?? []) {
    const date = e.startAt ? new Date(e.startAt * 1000).toISOString().slice(0, 10) : '?';
    console.log(
      `- ${e.name} [${e.videogame?.name ?? '?'}] ${e.state} · ${e.numEntrants ?? 0} entrants · ${date}\n  slug: ${e.slug}`,
    );
  }
}
