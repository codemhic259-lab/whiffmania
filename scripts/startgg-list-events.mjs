/**
 * Lists the events in start.gg tournaments (name, slug, state, entrants), to find slugs
 * for src/data/startgg-events.json. start.gg's web pages need a browser, so this asks the
 * API instead.
 *
 * Usage:  STARTGG_TOKEN=... node scripts/startgg-list-events.mjs tournament/<slug> [more…]
 * Several slugs may also be given space-separated in one argument. The live-results
 * workflow can run it too (Actions → Live results → Run workflow).
 *
 * An event slug (tournament/<slug>/event/<slug>) instead shows the event's latest sets
 * with what start.gg records about them (stream, seeds, game winners, characters), to see
 * what a live blog can say about each match.
 */
import { gqlPolite } from './startgg/client.js';

const QUERY = `
query TournamentEvents($slug: String!) {
  tournament(slug: $slug) {
    name
    events { name slug state numEntrants startAt videogame { name } }
  }
}`;

const SETS = `
query RecentSets($slug: String!) {
  event(slug: $slug) {
    name
    state
    sets(page: 1, perPage: 15, sortType: RECENT) {
      nodes {
        fullRoundText
        state
        winnerId
        stream { streamName streamSource }
        phaseGroup { displayIdentifier phase { name } }
        slots { entrant { id name initialSeedNum } standing { stats { score { value } } } }
        games { orderNum winnerId selections { entrant { id } character { name } } }
      }
    }
  }
}`;

const slugs = process.argv
  .slice(2)
  .flatMap((a) => a.split(/\s+/))
  .filter(Boolean);
const token = process.env.STARTGG_TOKEN?.trim();
const VALID = /^tournament\/[a-z0-9-]+(\/event\/[a-z0-9-]+)?$/;
if (!slugs.length || !slugs.every((s) => VALID.test(s))) {
  console.error(
    'Usage: node scripts/startgg-list-events.mjs tournament/<slug>[/event/<slug>] [more…]',
  );
  process.exit(1);
}
if (!token) {
  console.error('STARTGG_TOKEN is not set.');
  process.exit(1);
}

for (const slug of slugs.filter((s) => s.includes('/event/'))) {
  const data = await gqlPolite(token, SETS, { slug }).catch((err) => ({ error: err.message }));
  const e = data?.event;
  if (!e) {
    console.log(`\n${slug}: not found${data?.error ? ` (${data.error})` : ''}`);
    continue;
  }
  console.log(`\n${e.name} (${e.state}): latest sets`);
  for (const set of e.sets?.nodes ?? []) {
    const names = (set.slots ?? []).map(
      (sl) =>
        `${sl.entrant?.name ?? '?'} [id ${sl.entrant?.id ?? '?'}, seed ${sl.entrant?.initialSeedNum ?? '?'}] ${sl.standing?.stats?.score?.value ?? '-'}`,
    );
    const games = (set.games ?? [])
      .map((g) => {
        const chars = (g.selections ?? []).map((x) => x.character?.name).filter(Boolean);
        return `g${g.orderNum}:${g.winnerId}${chars.length ? `[${chars.join('/')}]` : ''}`;
      })
      .join(' ');
    const stream = set.stream ? `${set.stream.streamName} (${set.stream.streamSource})` : 'none';
    console.log(
      `- ${set.phaseGroup?.phase?.name ?? '?'} ${set.phaseGroup?.displayIdentifier ?? ''} · ${set.fullRoundText} · state ${set.state} · stream: ${stream}`,
    );
    console.log(`  ${names.join(' vs ')}${games ? `\n  games: ${games}` : ''}`);
  }
}

for (const slug of slugs.filter((s) => !s.includes('/event/'))) {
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
